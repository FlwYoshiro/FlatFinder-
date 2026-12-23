const assert = require("assert");
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const metadataPath = path.join(root, "backend", "ml", "data", "nepal_rentals.metadata.json");
const csvPath = path.join(root, "backend", "ml", "data", "nepal_rentals.csv");
const modelPath = path.join(root, "ml", "modelArtifacts.json");
const trainScript = path.join(root, "scripts", "trainModels.js");

const metadata = JSON.parse(fs.readFileSync(metadataPath, "utf8"));
const model = JSON.parse(fs.readFileSync(modelPath, "utf8"));
const rowCount = fs.readFileSync(csvPath, "utf8").trim().split(/\r?\n/).length - 1;

assert.strictEqual(metadata.source_type, "synthetic_demo");
assert.strictEqual(metadata.record_count, rowCount);
assert.strictEqual(model.data_provenance, "synthetic_demo");

try {
  execFileSync(process.execPath, [trainScript], { cwd: root, stdio: "pipe" });
  throw new Error("Training unexpectedly accepted synthetic data without opt-in.");
} catch (error) {
  assert.notStrictEqual(error.status, 0, "Training must refuse synthetic data by default.");
  assert.match(error.stderr.toString(), /synthetic demo data/i);
}

console.log("Synthetic dataset provenance is consistent and production training is guarded.");
