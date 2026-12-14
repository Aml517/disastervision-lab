"""Verified PyTorch preprocessing, segmentation inference, mask statistics, and perturbation lab."""

from __future__ import annotations

import base64
import io
import time
from typing import Any, Dict, List, Tuple

import numpy as np
import torch
from fastapi import HTTPException
from PIL import Image, ImageEnhance, UnidentifiedImageError

from app.config import CLASS_ID_TO_SPEC, CLASS_TAXONOMY
from app.models.unet_resnet import LoadedModelState

PALETTE_ARRAY = np.array([spec.rgb for spec in CLASS_TAXONOMY], dtype=np.uint8)


def _encode_png_b64(img: Image.Image) -> str:
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return base64.b64encode(buf.getvalue()).decode("ascii")


def validate_and_load_image(raw_bytes: bytes, max_upload_bytes: int) -> Image.Image:
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded image file is empty.")
    if len(raw_bytes) > max_upload_bytes:
        max_mb = max_upload_bytes // (1024 * 1024)
        raise HTTPException(
            status_code=413,
            detail=f"Uploaded image exceeds the {max_mb} MB size limit.",
        )
    try:
        with Image.open(io.BytesIO(raw_bytes)) as probe:
            probe.verify()
        img = Image.open(io.BytesIO(raw_bytes))
        img.load()
        return img
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise HTTPException(
            status_code=422,
            detail=f"Invalid or corrupted image file: {exc}",
        ) from exc


def compute_mask_statistics(mask: np.ndarray) -> Dict[str, Any]:
    if mask.ndim == 3:
        mask = mask[:, :, 0]
    unique_values = set(np.unique(mask).tolist())
    invalid_values = sorted(v for v in unique_values if v < 0 or v > 4)
    if invalid_values:
        raise HTTPException(
            status_code=422,
            detail=f"Mask contains unsupported class IDs {invalid_values}; expected 0..4.",
        )

    total_pixels = int(mask.size)
    counts = np.bincount(mask.astype(np.int64).ravel(), minlength=5)
    classes: List[Dict[str, Any]] = []
    for spec in CLASS_TAXONOMY:
        cnt = int(counts[spec.id])
        pct = round((cnt / total_pixels) * 100.0, 4) if total_pixels > 0 else 0.0
        classes.append(
            {
                "id": spec.id,
                "name": spec.name,
                "color_hex": spec.color_hex,
                "pixel_count": cnt,
                "pixel_percentage": pct,
            }
        )

    bg_pct = round((int(counts[0]) / total_pixels) * 100.0, 4) if total_pixels else 0.0
    damage_pct = (
        round((int(counts[1:].sum()) / total_pixels) * 100.0, 4)
        if total_pixels
        else 0.0
    )
    return {
        "width": int(mask.shape[1]),
        "height": int(mask.shape[0]),
        "total_pixels": total_pixels,
        "background_pixel_pct": bg_pct,
        "damage_pixel_pct": damage_pct,
        "classes": classes,
        "present_class_ids": [spec.id for spec in CLASS_TAXONOMY if counts[spec.id] > 0],
    }


def _preprocess_rgb(img: Image.Image, input_size: int) -> Tuple[Image.Image, torch.Tensor]:
    """Resizes RGB image to 128x128 and scales pixels to [0, 1] without ImageNet norm."""
    rgb = img.convert("RGB")
    resized = rgb.resize((input_size, input_size), Image.BILINEAR)
    arr = np.asarray(resized, dtype=np.float32) / 255.0
    tensor = torch.from_numpy(arr).permute(2, 0, 1).unsqueeze(0)
    return resized, tensor


def _render_mask_and_overlay(
    resized_rgb: Image.Image, pred_mask: np.ndarray, alpha: float = 0.52
) -> Tuple[Image.Image, Image.Image]:
    color_mask_arr = PALETTE_ARRAY[pred_mask]
    mask_img = Image.fromarray(color_mask_arr, mode="RGB")
    base_arr = np.asarray(resized_rgb, dtype=np.float32)
    mask_float = color_mask_arr.astype(np.float32)
    # Keep background pixels (class 0) subtle so underlying imagery remains legible
    blend_alpha = np.where(pred_mask == 0, alpha * 0.25, alpha)[..., None]
    overlay_arr = np.clip(
        base_arr * (1.0 - blend_alpha) + mask_float * blend_alpha, 0, 255
    ).astype(np.uint8)
    overlay_img = Image.fromarray(overlay_arr, mode="RGB")
    return mask_img, overlay_img


def _predict_tensor(
    model_state: LoadedModelState, tensor: torch.Tensor
) -> Tuple[np.ndarray, float]:
    if not model_state.inference_ready or model_state.model is None:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "CHECKPOINT_UNAVAILABLE",
                "message": model_state.status_message,
                "expected_checkpoint": str(model_state.checkpoint_path.name),
            },
        )
    start = time.perf_counter()
    with torch.inference_mode():
        logits = model_state.model(tensor.to(model_state.device))
        pred = torch.argmax(logits, dim=1).squeeze(0).cpu().numpy().astype(np.uint8)
    elapsed_ms = round((time.perf_counter() - start) * 1000.0, 2)
    return pred, elapsed_ms


def run_segmentation_inference(
    *,
    model_state: LoadedModelState,
    raw_bytes: bytes,
    max_upload_bytes: int,
    input_size: int = 128,
    model_id: str = "unet-resnet",
) -> Dict[str, Any]:
    if model_id != "unet-resnet":
        raise HTTPException(
            status_code=400,
            detail=(
                f"Model '{model_id}' is not inference-ready in this backend. "
                "Only 'unet-resnet' (with quick_unet.pth) has a verified inference pipeline."
            ),
        )

    orig_img = validate_and_load_image(raw_bytes, max_upload_bytes)
    orig_w, orig_h = orig_img.size
    resized_rgb, tensor = _preprocess_rgb(orig_img, input_size)
    pred_mask, inference_ms = _predict_tensor(model_state, tensor)

    mask_img, overlay_img = _render_mask_and_overlay(resized_rgb, pred_mask)
    stats = compute_mask_statistics(pred_mask)

    return {
        "model_id": "unet-resnet",
        "model_name": "U-Net (ResNet encoder)",
        "checkpoint": model_state.checkpoint_path.name,
        "inference_time_ms": inference_ms,
        "original_dimensions": {"width": orig_w, "height": orig_h},
        "model_input_dimensions": {"width": input_size, "height": input_size},
        "preprocessing": {
            "color_space": "RGB",
            "resize": f"{input_size} × {input_size}",
            "normalization": "0–1 float scaling (no ImageNet mean/std normalization)",
            "paired_pre_post": False,
        },
        "output_shape": [1, len(CLASS_ID_TO_SPEC), input_size, input_size],
        "mask_matrix": pred_mask.tolist(),
        "input_png_b64": _encode_png_b64(resized_rgb),
        "mask_png_b64": _encode_png_b64(mask_img),
        "overlay_png_b64": _encode_png_b64(overlay_img),
        "statistics": stats,
        "disclaimer": (
            "Experimental research output only. Predictions from U-Net (ResNet encoder) "
            "have not been validated for operational disaster assessment."
        ),
    }


def run_single_image_robustness(
    *,
    model_state: LoadedModelState,
    raw_bytes: bytes,
    max_upload_bytes: int,
    input_size: int = 128,
) -> Dict[str, Any]:
    """Runs deterministic input perturbations against the verified U-Net model."""
    orig_img = validate_and_load_image(raw_bytes, max_upload_bytes).convert("RGB")
    base_resized, base_tensor = _preprocess_rgb(orig_img, input_size)
    base_mask, base_ms = _predict_tensor(model_state, base_tensor)
    base_stats = compute_mask_statistics(base_mask)

    # Deterministic perturbation suite
    down_up = base_resized.resize((64, 64), Image.BILINEAR).resize(
        (input_size, input_size), Image.BILINEAR
    )
    rng = np.random.default_rng(42)
    noise_arr = np.asarray(base_resized, dtype=np.float32) / 255.0
    noisy = np.clip(noise_arr + rng.normal(0.0, 0.03, size=noise_arr.shape), 0.0, 1.0)
    noisy_img = Image.fromarray((noisy * 255.0).astype(np.uint8), mode="RGB")

    perturbations: List[Tuple[str, str, Image.Image]] = [
        ("brightness_085", "Brightness × 0.85", ImageEnhance.Brightness(base_resized).enhance(0.85)),
        ("brightness_115", "Brightness × 1.15", ImageEnhance.Brightness(base_resized).enhance(1.15)),
        ("contrast_120", "Contrast × 1.20", ImageEnhance.Contrast(base_resized).enhance(1.20)),
        ("resolution_64_up", "Downscale 64×64 → 128×128", down_up),
        ("gaussian_noise_003", "Gaussian Noise (σ = 0.03)", noisy_img),
    ]

    results: List[Dict[str, Any]] = []
    for key, label, p_img in perturbations:
        p_arr = np.asarray(p_img, dtype=np.float32) / 255.0
        p_tensor = torch.from_numpy(p_arr).permute(2, 0, 1).unsqueeze(0)
        p_mask, p_ms = _predict_tensor(model_state, p_tensor)
        p_stats = compute_mask_statistics(p_mask)
        agreement_pct = round(float((p_mask == base_mask).mean() * 100.0), 3)
        damage_delta = round(
            p_stats["damage_pixel_pct"] - base_stats["damage_pixel_pct"], 4
        )
        _, p_overlay = _render_mask_and_overlay(p_img, p_mask)

        results.append(
            {
                "id": key,
                "label": label,
                "pixel_agreement_with_baseline_pct": agreement_pct,
                "damage_pixel_pct": p_stats["damage_pixel_pct"],
                "damage_pct_delta": damage_delta,
                "inference_time_ms": p_ms,
                "overlay_png_b64": _encode_png_b64(p_overlay),
                "classes": p_stats["classes"],
            }
        )

    return {
        "model_id": "unet-resnet",
        "checkpoint": model_state.checkpoint_path.name,
        "measurement_scope": "single_image_deterministic_perturbations",
        "baseline": {
            "inference_time_ms": base_ms,
            "damage_pixel_pct": base_stats["damage_pixel_pct"],
            "classes": base_stats["classes"],
        },
        "perturbations": results,
    }
