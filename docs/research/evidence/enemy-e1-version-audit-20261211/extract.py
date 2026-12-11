#!/usr/bin/env python3
"""Compare the archived E1-A binding closure and its current manifest selection."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[4]
EVIDENCE = ROOT / "docs/research/evidence"
E1 = EVIDENCE / "enemy-e1-a-20261211"
HOLDER_READER = EVIDENCE / "enemy-e2-b-20261211/holder.py"


def load(path):
    return json.loads(path.read_text())


def fingerprint(path):
    data = path.read_bytes()
    return {
        "path": str(path),
        "bytes": len(data),
        "sha256": hashlib.sha256(data).hexdigest(),
        "md5": hashlib.md5(data).hexdigest(),
    }


def canonical_hash(value):
    encoded = json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(encoded.encode()).hexdigest()


def manifest_entry(manifest, key):
    matches = [
        row for row in manifest["abInfos"]
        if row["name"] == key or row["name"].rsplit(".", 2)[0] == key
    ]
    if len(matches) != 1:
        raise ValueError(f"Expected one manifest match for {key}, found {matches}")
    return matches[0]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", required=True, type=Path)
    args = parser.parse_args()
    out = args.out.resolve()
    archived = load(E1 / "holder.json")
    original_holder = Path(archived["source"]["path"])
    base = original_holder.parents[1]
    hot = base.parents[2] / "PersistentData/Bundles"
    roots = {"base": base, "hot": hot}
    manifests = {
        name: load(root / "hot_update_list.json")
        for name, root in roots.items()
    }
    sources = load(E1 / "prefabs.json")["sources"] + [archived["source"]]
    records = []
    for source in sources:
        relative = Path(source["path"]).relative_to(base).as_posix()
        key = relative if relative.endswith(".bin") else relative.rsplit(".", 2)[0]
        record = {"selectionKey": key, "archivedSource": source}
        for name, root in roots.items():
            row = manifest_entry(manifests[name], key)
            path = root / row["name"]
            record[name] = {
                "entry": row,
                "local": fingerprint(path) if path.is_file() else None,
            }
        record["sameManifestIdentity"] = all(
            record["base"]["entry"][k] == record["hot"]["entry"][k]
            for k in ("name", "hash", "md5", "abSize")
        )
        record["archiveMatchesBase"] = all(
            source[k] == record["base"]["local"][k] for k in ("bytes", "sha256")
        )
        record["localFilesEqual"] = (
            None if record["hot"]["local"] is None
            else record["base"]["local"]["sha256"] == record["hot"]["local"]["sha256"]
        )
        records.append(record)

    decoded = {}
    with tempfile.TemporaryDirectory(prefix="ark-e1-a-version-audit-") as directory:
        tmp = Path(directory)
        for name, root in roots.items():
            source = root / manifest_entry(manifests[name], "config/buff_template_holder")["name"]
            output = tmp / f"{name}.json"
            command = [
                sys.executable, str(HOLDER_READER),
                "--source", str(source), "--out", str(output),
                "--scan", str(tmp / "no-scan"),
            ]
            for key in archived["initialKeys"]:
                command.extend(["--key", key])
            subprocess.run(command, check=True, cwd=ROOT)
            decoded[name] = load(output)

    def summarize(data):
        return {
            "source": data["source"],
            "holder": data["holder"],
            "initialKeys": data["initialKeys"],
            "missing": data["missing"],
            "count": len(data["templates"]),
            "canonicalTemplatesSha256": canonical_hash(data["templates"]),
        }

    base_value, hot_value = decoded["base"], decoded["hot"]
    result = {
        "scope": "E1-A only, current local manifests, actual archived key closure; no runtime or decompile.",
        "manifests": {
            name: {
                **fingerprint(root / "hot_update_list.json"),
                **{k: manifests[name][k] for k in ("versionId", "manifestName", "manifestVersion")},
            }
            for name, root in roots.items()
        },
        "sourceComparisons": records,
        "holderComparison": {
            "archivedEqualsBase": archived == base_value,
            "base": summarize(base_value),
            "hot": summarize(hot_value),
            "sameTemplates": base_value["templates"] == hot_value["templates"],
            "sameInitialKeys": base_value["initialKeys"] == hot_value["initialKeys"],
            "sameMissing": base_value["missing"] == hot_value["missing"],
            "selectedKeys": [t["templateKey"] for t in base_value["templates"]],
        },
    }
    out.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")


if __name__ == "__main__":
    main()
