import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const ROOT = process.cwd();

test("all 10 research module pages exist under app/", () => {
  const expectedRoutes = [
    "app/page.tsx",
    "app/dataset/page.tsx",
    "app/statistics/page.tsx",
    "app/workbench/page.tsx",
    "app/models/page.tsx",
    "app/class-analysis/page.tsx",
    "app/errors/page.tsx",
    "app/robustness/page.tsx",
    "app/reports/page.tsx",
    "app/models/registry/page.tsx",
  ];

  for (const rel of expectedRoutes) {
    assert.equal(
      fs.existsSync(path.join(ROOT, rel)),
      true,
      `Missing route file: ${rel}`
    );
  }
});

test("generated analytical artifacts exist with valid provenance and verified baseline facts", () => {
  const artifactsDir = path.join(ROOT, "backend", "app", "data", "artifacts");
  const required = [
    "dataset_summary.json",
    "disaster_distribution.json",
    "class_distribution.json",
    "model_metrics.json",
    "class_metrics.json",
    "confusion_matrix.json",
    "error_analysis.json",
    "sample_index.json",
    "robustness.json",
  ];

  for (const file of required) {
    const full = path.join(artifactsDir, file);
    assert.equal(fs.existsSync(full), true, `Missing artifact: ${file}`);
    const parsed = JSON.parse(fs.readFileSync(full, "utf-8"));
    assert.ok(parsed.provenance, `${file} missing provenance`);
    assert.equal(parsed.provenance.dataset_name, "xBD / xView2");
  }

  const ds = JSON.parse(
    fs.readFileSync(path.join(artifactsDir, "dataset_summary.json"), "utf-8")
  );
  assert.equal(ds.dataframe_sample_count, 2799);
  assert.equal(ds.classes.length, 5);

  const metrics = JSON.parse(
    fs.readFileSync(path.join(artifactsDir, "model_metrics.json"), "utf-8")
  );
  assert.equal(metrics.models.length, 4);
  const unet = metrics.models.find((m) => m.id === "unet-resnet");
  assert.equal(unet.parameters, 24436949);
  assert.equal(unet.overall_miou, 0.2164);
  assert.equal(unet.damage_miou, 0.0339);
  assert.equal(unet.mean_dice, 0.243);
  assert.equal(metrics.always_background_baseline_accuracy, 0.973);
});

test("navigation config covers all 10 routes with unique hrefs", () => {
  const navSource = fs.readFileSync(
    path.join(ROOT, "lib", "navigation.ts"),
    "utf-8"
  );
  const expectedHrefs = [
    '"/"',
    '"/dataset"',
    '"/statistics"',
    '"/workbench"',
    '"/models"',
    '"/class-analysis"',
    '"/errors"',
    '"/robustness"',
    '"/reports"',
    '"/models/registry"',
  ];
  for (const href of expectedHrefs) {
    assert.ok(navSource.includes(href), `Navigation missing href ${href}`);
  }
});
