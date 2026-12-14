"""ResNet34-encoder U-Net matching the 24,436,949-parameter state dictionary layout.

Compatible with segmentation_models_pytorch.Unet(encoder_name="resnet34", classes=5)
checkpoint keys (`encoder.*`, `decoder.blocks.*`, `segmentation_head.0.*`) without
requiring external wrapper packages.
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Optional

import torch
import torch.nn as nn
import torch.nn.functional as F
from torchvision.models import resnet34

EXPECTED_UNET_PARAMETERS = 24_436_949


class Conv2dReLU(nn.Sequential):
    def __init__(
        self,
        in_channels: int,
        out_channels: int,
        kernel_size: int = 3,
        padding: int = 1,
    ) -> None:
        super().__init__(
            nn.Conv2d(
                in_channels,
                out_channels,
                kernel_size=kernel_size,
                padding=padding,
                bias=False,
            ),
            nn.BatchNorm2d(out_channels),
            nn.ReLU(inplace=True),
        )


class DecoderBlock(nn.Module):
    def __init__(
        self,
        in_channels: int,
        skip_channels: int,
        out_channels: int,
    ) -> None:
        super().__init__()
        self.conv1 = Conv2dReLU(
            in_channels + skip_channels,
            out_channels,
            kernel_size=3,
            padding=1,
        )
        self.conv2 = Conv2dReLU(
            out_channels,
            out_channels,
            kernel_size=3,
            padding=1,
        )

    def forward(
        self, x: torch.Tensor, skip: Optional[torch.Tensor] = None
    ) -> torch.Tensor:
        x = F.interpolate(x, scale_factor=2, mode="nearest")
        if skip is not None:
            if x.shape[-2:] != skip.shape[-2:]:
                x = F.interpolate(x, size=skip.shape[-2:], mode="nearest")
            x = torch.cat([x, skip], dim=1)
        x = self.conv1(x)
        x = self.conv2(x)
        return x


class UnetDecoder(nn.Module):
    def __init__(
        self,
        encoder_channels: tuple[int, ...] = (3, 64, 64, 128, 256, 512),
        decoder_channels: tuple[int, ...] = (256, 128, 64, 32, 16),
    ) -> None:
        super().__init__()
        # Reverse encoder channels from deepest stage outward: (512, 256, 128, 64, 64)
        enc_reversed = encoder_channels[1:][::-1]
        head_channels = enc_reversed[0]
        in_channels = (head_channels,) + decoder_channels[:-1]
        skip_channels = enc_reversed[1:] + (0,)

        self.center = nn.Identity()
        self.blocks = nn.ModuleList(
            [
                DecoderBlock(in_ch, skip_ch, out_ch)
                for in_ch, skip_ch, out_ch in zip(
                    in_channels, skip_channels, decoder_channels
                )
            ]
        )

    def forward(self, features: List[torch.Tensor]) -> torch.Tensor:
        # features: [input, stage1(64), stage2(64), stage3(128), stage4(256), stage5(512)]
        features = features[1:][::-1]
        head = features[0]
        skips = features[1:]

        x = self.center(head)
        for idx, decoder_block in enumerate(self.blocks):
            skip = skips[idx] if idx < len(skips) else None
            x = decoder_block(x, skip)
        return x


class ResNet34Encoder(nn.Module):
    """ResNet-34 backbone exposing stage feature maps without the classification FC head."""

    def __init__(self) -> None:
        super().__init__()
        backbone = resnet34(weights=None)
        self.conv1 = backbone.conv1
        self.bn1 = backbone.bn1
        self.relu = backbone.relu
        self.maxpool = backbone.maxpool
        self.layer1 = backbone.layer1
        self.layer2 = backbone.layer2
        self.layer3 = backbone.layer3
        self.layer4 = backbone.layer4

    def forward(self, x: torch.Tensor) -> List[torch.Tensor]:
        features: List[torch.Tensor] = [x]
        x = self.conv1(x)
        x = self.bn1(x)
        x = self.relu(x)
        features.append(x)  # 64 ch, H/2
        x = self.maxpool(x)
        x = self.layer1(x)
        features.append(x)  # 64 ch, H/4
        x = self.layer2(x)
        features.append(x)  # 128 ch, H/8
        x = self.layer3(x)
        features.append(x)  # 256 ch, H/16
        x = self.layer4(x)
        features.append(x)  # 512 ch, H/32
        return features


class ResNet34UNet(nn.Module):
    """5-class semantic segmentation U-Net with ResNet-34 encoder (24,436,949 params)."""

    def __init__(self, num_classes: int = 5) -> None:
        super().__init__()
        self.encoder = ResNet34Encoder()
        self.decoder = UnetDecoder()
        self.segmentation_head = nn.Sequential(
            nn.Conv2d(16, num_classes, kernel_size=3, padding=1)
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        features = self.encoder(x)
        decoder_output = self.decoder(features)
        return self.segmentation_head(decoder_output)


@dataclass
class LoadedModelState:
    model: Optional[ResNet34UNet]
    checkpoint_path: Path
    checkpoint_available: bool
    checkpoint_verified: bool
    inference_ready: bool
    parameter_count: int
    device: str
    status_message: str


def _extract_state_dict(raw_obj: Any) -> Dict[str, torch.Tensor]:
    if isinstance(raw_obj, dict):
        for candidate in ("state_dict", "model_state_dict", "model"):
            nested = raw_obj.get(candidate)
            if isinstance(nested, dict):
                raw_obj = nested
                break
        return {
            key.removeprefix("module."): value
            for key, value in raw_obj.items()
            if isinstance(value, torch.Tensor)
        }
    raise ValueError("Unsupported checkpoint object; expected a PyTorch state_dict.")


def load_unet_checkpoint(checkpoint_path: Path) -> LoadedModelState:
    """Loads `quick_unet.pth` if present; never falls back to random weights."""
    device_name = "cuda" if torch.cuda.is_available() else "cpu"

    if not checkpoint_path.exists():
        return LoadedModelState(
            model=None,
            checkpoint_path=checkpoint_path,
            checkpoint_available=False,
            checkpoint_verified=False,
            inference_ready=False,
            parameter_count=EXPECTED_UNET_PARAMETERS,
            device=device_name,
            status_message=(
                f"Checkpoint file not found at '{checkpoint_path}'. "
                "Randomly initialized weights are disabled; mount quick_unet.pth to enable inference."
            ),
        )

    try:
        raw_checkpoint = torch.load(
            checkpoint_path, map_location="cpu", weights_only=True
        )
        state_dict = _extract_state_dict(raw_checkpoint)
        model = ResNet34UNet(num_classes=5)
        model.load_state_dict(state_dict, strict=True)
        model.to(device_name)
        model.eval()
        param_count = sum(p.numel() for p in model.parameters())
        return LoadedModelState(
            model=model,
            checkpoint_path=checkpoint_path,
            checkpoint_available=True,
            checkpoint_verified=True,
            inference_ready=True,
            parameter_count=param_count,
            device=device_name,
            status_message="Checkpoint verified and loaded cleanly with strict key matching.",
        )
    except Exception as exc:
        return LoadedModelState(
            model=None,
            checkpoint_path=checkpoint_path,
            checkpoint_available=True,
            checkpoint_verified=False,
            inference_ready=False,
            parameter_count=EXPECTED_UNET_PARAMETERS,
            device=device_name,
            status_message=f"Checkpoint verification failed: {exc}",
        )
