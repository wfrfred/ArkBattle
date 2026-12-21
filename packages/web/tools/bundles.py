"""Read native components and buff templates from installed Windows Unity bundles."""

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
trees = _tools["helper"].trees
Reader = _tools["Reader"]


def files(path: Path):
    for name, data in _tools["bundle"](path)[0]:
        if not name.endswith((".resource", ".resS")):
            yield name, data, _tools["serialized"](data)["objects"]


def script_names(root: Path) -> dict:
    return {
        (name, obj["id"]): _tools["script"](obj, data)["cl"]
        for name, data, objects in files(root / _MONO)
        for obj in objects
        if obj["classid"] == 115
    }


def _local_id(pointer: dict) -> int | None:
    return pointer["m_PathID"] if pointer["m_FileID"] == 0 else None


def decode_object(data, obj, layouts):
    start = obj["start"]
    return _decode(data[start:start + obj["size"]], layouts[obj["typeid"]])


def _hierarchy(data, objects, layouts) -> dict[int, str]:
    names, transforms = {}, {}
    for obj in objects:
        if obj["classid"] == 1:  # GameObject
            reader = Reader(data, p=obj["start"])
            reader.read(reader.val("i") * 12)  # Component PPtrs
            reader.val("i")  # Layer
            names[obj["id"]] = reader.string()
        elif obj["classid"] == 4:  # Transform
            value = decode_object(data, obj, layouts)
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


def component_name(filename, externals, scripts, value):
    script = value["common:490"]
    source = filename
    if script["m_FileID"]:
        source = externals[script["m_FileID"] - 1]["path"].rsplit("/", 1)[-1]
    return scripts[source, script["m_PathID"]]


def components(path: Path, scripts: dict, roots: set[str] | None = None, *, field=None):
    for filename, data, objects in files(path):
        layouts, externals = trees(data)
        paths = _hierarchy(data, objects, layouts)
        for obj in objects:
            if obj["classid"] != 114:  # MonoBehaviour
                continue
            layout = layouts[obj["typeid"]]
            if field and not any(node["name"] == field for node in layout):
                continue
            reader = Reader(data, p=obj["start"])
            file_id, owner = reader.val("i"), reader.val("q")
            if file_id or owner not in paths:
                continue
            hierarchy = paths[owner]
            if roots is not None and hierarchy.partition("/")[0] not in roots:
                continue

            value = decode_object(data, obj, layouts)
            yield {
                "path": hierarchy,
                "component": component_name(filename, externals, scripts, value),
                "value": {k: v for k, v in value.items() if not k.startswith("common:")},
                "id": obj["id"],
                "owner": owner,
            }


def named_bundles(directory: Path, wanted: set[str]):
    # A content hash may appear between the asset name and .ab.
    for path in directory.glob("*.ab"):
        key = path.name.partition(".")[0]
        if key in wanted:
            yield key, path


def read_operators(root: Path, roster: dict[str, dict[str, str]]) -> tuple[dict, dict]:
    """Run from the repository root. Preserve serialized PPtrs inside component values."""
    if not roster:
        return {}, {}
    scripts = script_names(root)
    characters = {
        key: list(components(path, scripts, {key}))
        for key, path in named_bundles(root / "charpack", set(roster))
    }
    missing = [f"charpack/{key}" for key in sorted(roster) if not characters.get(key)]
    if missing:
        raise ValueError("Missing binding components: " + ", ".join(missing))

    skills = {}
    wanted = {prefab for group in roster.values() for prefab in group.values()}
    path, = (root / "battle/prefabs").glob("[[]uc[]]skills.*.ab")
    for row in components(path, scripts, wanted):
        skills.setdefault(row["path"].partition("/")[0], []).append(row)
    return characters, skills


def read_templates(root: Path):
    path, = (root / "config").glob("buff_template_holder.*.ab")
    for _, data, objects in files(path):
        layouts, _ = trees(data)
        for obj in objects:
            if obj["classid"] != 114:
                continue
            if not any(field["name"] == "_templates" for field in layouts[obj["typeid"]]):
                continue
            yield from decode_object(data, obj, layouts)["_templates"]["Array"]


def read_enemies(root: Path, prefabs: set[str]) -> dict:
    scripts = script_names(root)
    result = {}
    for path in sorted((root / "battle").glob("enm_pfb_*.ab")):
        for row in components(path, scripts, prefabs):
            result.setdefault(row["path"].partition("/")[0], []).append(row)
    if missing := prefabs - result.keys():
        raise ValueError("Missing enemy prefabs: " + ", ".join(sorted(missing)))
    return result
