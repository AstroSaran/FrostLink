"""Make an IAM-only SAM bundle without a web distribution, secrets or local databases."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from tempfile import TemporaryDirectory
import subprocess

ROOT = Path(__file__).resolve().parents[1]
RUNTIME = """APACHE-2.0.txt data.js field.js policy.js reserve.cedar shift.js
cloud/handler.js cloud/private.js cloud/verification.js data/delhi.json data/cities.json ml/reporting.json
ml/compare.js ml/outlook.json ml/predictions.json ml/gpu/model.json ml/gpu/predictions.json
web/intake.js web/recognize.js web/model.js web/planner.js
node_modules/@cedar-policy/cedar-wasm/package.json
node_modules/@cedar-policy/cedar-wasm/nodejs/package.json
node_modules/@cedar-policy/cedar-wasm/nodejs/cedar_wasm.js
node_modules/@cedar-policy/cedar-wasm/nodejs/cedar_wasm_bg.wasm""".split()
CONTROL = ["private.yaml", "cloud/check-private.js", "docs/PRIVATE_AWS.md", "cloud/budget.yaml"]


def package(target):
    subprocess.run(["node", "cloud/stage.js"], check=True, cwd=ROOT)
    with ZipFile(target, "w", compression=ZIP_DEFLATED) as bundle:
        for path in CONTROL + [".stage/" + s for s in RUNTIME]:
            bundle.write(ROOT / path, path)
    with TemporaryDirectory(prefix="frostlink-iam-") as temp, ZipFile(target) as bundle:
        assert bundle.testzip() is None
        bundle.extractall(temp)
        subprocess.run(["node", "cloud/check-private.js"], cwd=temp, check=True)
    print(f"Validated private archive with {len(RUNTIME)} runtime files.")


if __name__ == "__main__":
    package(ROOT / "FrostLink_Private_AWS_1.0.0.zip")
