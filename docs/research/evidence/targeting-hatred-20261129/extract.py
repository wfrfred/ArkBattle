#!/usr/bin/env python3
# /// script
# requires-python = ">=3.11"
# dependencies = ["capstone==5.0.7"]
# ///
"""Fingerprint-bound supplemental selection for the ordinary hatred comparison."""
import argparse
import json
import struct
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path.cwd() / ".agents/skills/arkbattle-native-research/scripts"))
from native import Native, fingerprint


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    n = Native(args.game)
    provenance = n.provenance()
    expected = {"dll": "cf7956bf88a61986859ef55c026d231713e2d12cf69ffd9a19779ab491cf76ff",
                "metadata": "e58fb854ae519bc22f7d8bc7ac83502425a51b896a907a3374f5215202f9caa5"}
    if any(provenance["client"][k]["sha256"] != v for k, v in expected.items()):
        raise ValueError("different client; relocate all selections")
    provenance["extractionScript"] = fingerprint(Path(__file__))
    count, spec_table = n.pe.unpack("<2Q", n.registration + 64)
    specs = list(struct.iter_unpack("<3i", n.pe.read(spec_table, count * 12)))
    count, method_table = n.pe.unpack("<2Q", n.registration + 32)
    rows = list(struct.iter_unpack("<4i", n.pe.read(method_table, count * 16)))
    selected = [row for row in rows if 0 <= row[0] < len(specs) and specs[row[0]][0] in (76034, 76035)]
    by_method = {specs[row[0]][0]: row for row in selected}
    compare = by_method[76034]
    cctor = by_method[76035]
    # Locate the generic code pointer table by the unique previously resolved
    # WeightedTarget<Entity>.CompareTo entry, then resolve the cctor in that table.
    sites = [n.pe.address(off) for off in n.pe.find(struct.pack("<Q", 0x185795910))]
    assert len(sites) == 1
    pointer_base = sites[0] - compare[1] * 8
    bindings = []
    for row in (compare, cctor):
        spec = specs[row[0]]
        address = n.pe.unpack("<Q", pointer_base + row[1] * 8)[0]
        _, insts = n.pe.unpack("<2Q", n.registration + 16)
        inst = n.pe.unpack("<Q", insts + 8 * spec[1])[0]
        argc, argv = n.pe.unpack("<2Q", inst)
        args_types = [n.type_name(pointer=n.pe.unpack("<Q", argv + 8 * i)[0]) for i in range(argc)]
        assert args_types == ["object"]
        bindings.append({"method": n.method(spec[0]), "methodSpecIndex": row[0], "methodSpec": spec,
                         "genericMethodRow": row, "classTypeArguments": args_types,
                         "pointerTableSlot": hex(pointer_base + row[1] * 8), "address": hex(address)})
    result = {
        "metadataRegistration": hex(n.registration),
        "methodSpecTable": hex(spec_table),
        "genericMethodTable": hex(method_table),
        "genericMethodPointerTable": hex(pointer_base),
        "bindings": bindings,
        "cctor": n.disassemble_at(int(bindings[1]["address"], 16)),
        "floatConversion": n.disassemble_at(0x18695e180),
        "floatScale": {"address": "0x18737e484", "value": n.pe.unpack("<f", 0x18695e188 + 0xa202fc)[0]},
        "hatredGapFloat": {"address": "0x1870aded8", "value": n.pe.unpack("<f", 0x1870aded8)[0]},
        "gapJumpTables": [{"address": hex(base), "entries": [hex(n.pe.base + i) for i in n.pe.unpack("<11I", base)]}
                          for base in (0x180a2b050, 0x180a2167c)],
    }
    args.out.mkdir(parents=True, exist_ok=True)
    (args.out / "native.json").write_text(json.dumps({"provenance": provenance, "result": result}, ensure_ascii=False, indent=2) + "\n")


if __name__ == "__main__":
    main()
