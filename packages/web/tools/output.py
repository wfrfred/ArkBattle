"""Write binding metadata with the repository's JSON formatting."""

import json
import subprocess


def write_tables(tables):
    for path, table in tables.items():
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(table, ensure_ascii=False, indent=2) + "\n")
    subprocess.run(["node_modules/.bin/prettier", "--write", *tables], check=True)
