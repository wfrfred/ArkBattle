"""Read root FX mounting settings from installed Windows Unity bundles."""

from pathlib import Path

import bundles

# IL2CPP enum values interleave special points with later additions.
_SPAWN = (
    "NONE", "FOOT_POINT", "HIT_POINT", "MUZZLE_POINT", "HEAD_POINT", "GROUND_CENTER",
    "MUZZLE_POINT_WITHOUT_ROTATION", "GROUND_CENTER_WITH_ZERO_HEIGHT",
    *(f"MP_SPECIAL_{i}" for i in range(4)),
    "CAMERA",
    *(f"MP_SPECIAL_{i}" for i in range(4, 8)),
    "TILE_CENTER",
    *(f"MP_SPECIAL_{i}" for i in range(8, 16)),
    "GROUND_CENTER_WITH_TILE_HEIGHT",
    *(f"MP_SPECIAL_{i}" for i in range(16, 24)),
    "GROUND_CENTER_WITH_HIGHLAND_HEIGHT",
)
_MOUNT_POINTS = (
    "FOOT", "HIT", "MUZZLE", "HEAD", "UI", "SPECIAL_0", "SPECIAL_1", "GROUND",
    *(f"SPECIAL_{i}" for i in range(2, 24)),
)
_ROTATE = ("NONE", "FLIP_TWO_SIDE", "FOUR_DIRECTION", "FIXED_DIRECTION", "ANY_DIR")


def _symbol(names, value):
    return names[value] if 0 <= value < len(names) else value


def mount_point(value):
    return _symbol(_MOUNT_POINTS, value)


def launch_mounts(data):
    result = {}
    if "_mountPointType" in data:
        result["mount"] = mount_point(data["_mountPointType"])
    if data.get("_useMountGroup"):
        group = data["_mountGroup"]
        result["mountGroup"] = {
            "loopType": {0: "RANDOM", 1: "LOOP"}[group["loopType"]],
            "mounts": [mount_point(v) for v in group["mountPoints"]["Array"]],
        }
    if data.get("_enableMountPointGroup"):
        result["mountPointGroup"] = [mount_point(v) for v in data["_mountPointGroup"]["Array"]]
    if "_duoMountPointType" in data:
        result["duoMount"] = mount_point(data["_duoMountPointType"])
    for key in ("mountPointForProjectiles", "multiProjectileMountPointTypes", "exMounts"):
        if values := data.get("_" + key, {}).get("Array"):
            result[key] = [mount_point(v) for v in values]
    return result


def _settings(component, value):
    if component in ("FollowMountPoint", "StableFollowMountPoint"):
        result = {"follow": mount_point(value["_mountPointType"])}
        for field in ("followScaleSign", "followScale", "keepOriginRotation"):
            if value.get("_" + field):
                result[field] = True
        if value.get("_scaleMultiplier", 1) != 1:
            result["scaleMultiplier"] = value["_scaleMultiplier"]
        return result
    if component not in ("ParticleEffect", "EmptyEffect", "SimpleEffect"):
        return {}
    result = {"spawn": _symbol(_SPAWN, value["_spawnLocation"])}
    if component == "ParticleEffect" and "_rotateType" in value:
        result["rotate"] = _symbol(_ROTATE, value["_rotateType"])
    for field in ("useBodyRotation", "holdByOwner", "overwriteHeight", "leftIsDefault"):
        if value.get("_" + field):
            result[field] = True
    if value.get("_heightOffset"):
        result["heightOffset"] = value["_heightOffset"]
    return result


def _roots(data, objects, wanted):
    # AssetBundle.m_Container maps public keys to GameObjects whose names can differ.
    for obj in objects:
        if obj["classid"] != 142:
            continue
        reader = bundles.Reader(data, p=obj["start"])
        reader.string()
        reader.read(reader.val("i") * 12)  # m_PreloadTable PPtrs
        for _ in range(reader.val("i")):
            path = reader.string().lower()
            _, _, file_id = reader.val("iii")  # preloadIndex, preloadSize, asset.m_FileID
            owner = reader.val("q")
            if file_id or not path.endswith(".prefab"):
                continue
            key = path.rsplit("/", 1)[-1].removesuffix(".prefab")
            if key in wanted:
                yield owner, key


def _mounts(filename, data, objects, scripts, wanted):
    roots = list(_roots(data, objects, wanted))
    if not roots:
        return
    settings = {owner: {} for owner, _ in roots}
    layouts, externals = bundles.trees(data)
    types = {
        i for i, layout in enumerate(layouts)
        if any(node["name"] in ("_spawnLocation", "_mountPointType") for node in layout)
    }
    for obj in objects:
        if obj["classid"] != 114 or obj["typeid"] not in types:
            continue
        reader = bundles.Reader(data, p=obj["start"])
        if reader.val("i"):
            continue
        owner = reader.val("q")
        if owner not in settings:
            continue
        value = bundles.decode_object(data, obj, layouts)
        if not value["common:349"]:  # m_Enabled
            continue
        component = bundles.component_name(filename, externals, scripts, value)
        settings[owner].update(_settings(component, value))
    for owner, key in roots:
        yield key, settings[owner]


def read_mounts(root: Path, keys: set[str]) -> dict:
    """Preserve requested spelling. An empty mapping denotes a prefab without mount settings."""
    if not keys:
        return {}
    wanted = {}
    for key in sorted(keys):
        wanted.setdefault(key.lower(), []).append(key)
    scripts = bundles.script_names(root)
    effects = (root / "battle/prefabs/effects").rglob("*.ab")
    groups = (root / "pkgrps").rglob("btl_pfb_fx_*.ab")
    prefixes = {key.partition("_")[0] for key in wanted}

    def priority(path):
        name = path.name.partition(".")[0].removeprefix("btl_pfb_fx_")
        return name.partition("_")[0] not in prefixes, path

    result = {}
    for path in sorted([*effects, *groups], key=priority):
        for filename, data, objects in bundles.files(path):
            for key, settings in _mounts(filename, data, objects, scripts, wanted):
                for original in wanted.pop(key, ()):
                    result[original] = settings
            if not wanted:
                return result
    return result
