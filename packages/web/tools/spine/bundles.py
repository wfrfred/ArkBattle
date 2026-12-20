"""Read Spine binding components from installed Windows Unity bundles."""

import json
import runpy
import sys
from pathlib import Path

_MONO = "anon/76d3c22213155a6eeaed6d0e36b96036.bin"


def _load_decoder():
    # The archived script imports unity_assets and changes process-wide settings.
    search_path, no_bytecode = sys.path[:], sys.dont_write_bytecode
    try:
        return runpy.run_path(
            "docs/research/evidence/targeting-pipeline-20261109/content/extract_content.py"
        )
    finally:
        sys.path[:] = search_path
        sys.dont_write_bytecode = no_bytecode


_tools = _load_decoder()
_decode = _tools["decode"]
_trees = _tools["helper"].trees
_Reader = _tools["Reader"]


def _files(path: Path):
    for name, data in _tools["bundle"](path)[0]:
        if not name.endswith((".resource", ".resS")):
            yield name, data, _tools["serialized"](data)["objects"]


def _script_names(root: Path) -> dict:
    return {
        (name, obj["id"]): _tools["script"](obj, data)["cl"]
        for name, data, objects in _files(root / _MONO)
        for obj in objects
        if obj["classid"] == 115
    }


def _local_id(pointer: dict) -> int | None:
    return pointer["m_PathID"] if pointer["m_FileID"] == 0 else None


def _value(data, obj, layouts):
    start = obj["start"]
    return _decode(data[start:start + obj["size"]], layouts[obj["typeid"]])


def _hierarchy(data, objects, layouts) -> dict[int, str]:
    names, transforms = {}, {}
    for obj in objects:
        if obj["classid"] == 1:  # GameObject
            reader = _Reader(data, p=obj["start"])
            reader.read(reader.val("i") * 12)  # Component PPtrs
            reader.val("i")  # Layer
            names[obj["id"]] = reader.string()
        elif obj["classid"] == 4:  # Transform
            value = _value(data, obj, layouts)
            transforms[obj["id"]] = (
                _local_id(value["common:374"]),
                _local_id(value["m_Father"]),
            )

    paths = {}
    for tid, (owner, _) in transforms.items():
        parts = []
        while tid:
            game_object, parent = transforms[tid]
            if game_object is None or parent is None:
                break
            parts.append(names[game_object])
            tid = parent
        else:
            paths[owner] = "/".join(reversed(parts))
    return paths


def _components(path: Path, scripts: dict, roots: set[str] | None):
    for filename, data, objects in _files(path):
        layouts, externals = _trees(data)
        paths = _hierarchy(data, objects, layouts)
        for obj in objects:
            if obj["classid"] != 114:  # MonoBehaviour
                continue
            layout = layouts[obj["typeid"]]
            if roots is None and not any(node["name"] == "_animations" for node in layout):
                continue
            reader = _Reader(data, p=obj["start"])
            file_id, owner = reader.val("i"), reader.val("q")
            if file_id or owner not in paths:
                continue
            hierarchy = paths[owner]
            if roots is not None and hierarchy.partition("/")[0] not in roots:
                continue

            value = _value(data, obj, layouts)
            script = value["common:490"]
            source = filename
            if script["m_FileID"]:
                source = externals[script["m_FileID"] - 1]["path"].split("/")[-1]
            yield {
                "path": hierarchy,
                "component": scripts[source, script["m_PathID"]],
                "value": {k: v for k, v in value.items() if not k.startswith("common:")},
                "id": obj["id"],
                "owner": owner,
            }


def _bundles(directory: Path, wanted: set[str]):
    # A content hash may appear between the asset name and .ab.
    for path in directory.glob("*.ab"):
        key = path.name.partition(".")[0]
        if key in wanted:
            yield key, path


def read_bindings(root: Path, roster: dict[str, list[str]]) -> tuple[dict, dict, dict]:
    """Run from the repository root. Preserve serialized PPtrs inside component values."""
    if not roster:
        return {}, {}, {}
    scripts = _script_names(root)
    characters = set(roster)
    charpack, chararts, prefabs = {}, {}, {}
    for key, path in _bundles(root / "charpack", characters):
        charpack[key] = list(_components(path, scripts, {key}))
    for key, path in _bundles(root / "chararts", characters):
        chararts[key] = list(_components(path, scripts, None))

    missing = [
        f"{folder}/{key}"
        for folder, rows in (("charpack", charpack), ("chararts", chararts))
        for key in sorted(characters) if not rows.get(key)
    ]
    if missing:
        raise ValueError("Missing binding components: " + ", ".join(missing))

    wanted = {skill for group in roster.values() for skill in group}
    path, = (root / "battle/prefabs").glob("[[]uc[]]skills.*.ab")
    for row in _components(path, scripts, wanted):
        prefabs.setdefault(row["path"].partition("/")[0], []).append(row)
    return charpack, chararts, prefabs


def read_switches(root: Path) -> dict:
    path, = (root / "config").glob("buff_template_holder.*.ab")
    result = {}
    for _, data, objects in _files(path):
        layouts, _ = _trees(data)
        for obj in objects:
            if obj["classid"] != 114:
                continue
            if not any(field["name"] == "_templates" for field in layouts[obj["typeid"]]):
                continue
            for template in _value(data, obj, layouts)["_templates"]["Array"]:
                for event in template["eventToActions"]["_items"]["Array"]:
                    actions = event["value"]["SerializedState"]
                    key = template["templateKey"]
                    # Yu switches mode when her opening cast removes this buff.
                    trigger = 1 if key == "yu_s_3[mode_restart]" else 0
                    if event["key"] == trigger and "+SwitchMode" in actions:
                        result[key] = json.loads(actions)
    return result


def read_enemies(root: Path, prefabs: set[str]) -> dict:
    scripts = _script_names(root)
    result = {}
    for path in sorted((root / "battle").glob("enm_pfb_*.ab")):
        for row in _components(path, scripts, prefabs):
            result.setdefault(row["path"].partition("/")[0], []).append(row)
    if missing := prefabs - result.keys():
        raise ValueError("Missing enemy prefabs: " + ", ".join(sorted(missing)))
    return result
