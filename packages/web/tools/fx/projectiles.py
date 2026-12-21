"""Extract trail, contact and independent behaviours from the selected projectile prefab."""

from collections import defaultdict

import bundles
from fx.buffs import buff_effects
from fx.emitters import array
from fx.mounts import mount_point

_EVENTS = {
    "_effectsWhenHit": "onHit",
    "_effectsWhenReached": "onReached",
    "_effectsWhenStart": "onStart",
    "_effectsWhenStop": "onStop",
    "_effectsToTargetWhenStart": "toTargetOnStart",
    "_effectsToTileWhenStart": "toTileOnStart",
    "_effectOnTrigger": "onTrigger",
    "_effectsWhenSelect": "onSelect",
    "_effectsAlignToTargetDirection": "alignToTargetDirection",
    "_effectsAlignToProjectileDirection": "alignToProjectileDirection",
    "_effectsAlignToProjectileDirectionWhenDirRight": "alignToProjectileDirectionWhenDirRight",
}
_FLAGS = (
    "onlyPlayHitEffectOnTraceTarget", "onlyPlayHitEffectOnNotTraceTarget",
    "onlyPlayHitEffectOnce", "clearHitEffectOnStop", "clearPlayEffectOnStop",
    "clearEffectsOnTileOnStop", "clearReachedEffectWhenStop", "alwaysPlayStartEffects",
    "playStartEffectOnlyOnProjectile", "useSourceFaceVector", "useSourceFaceVectorOnHit",
    "useSourceFaceVectorOnStart", "forceReachTargetGround", "followTargetGround",
    "useTraceTargetWhenReach", "setReachEffectOnProjectile", "syncEffectScaleViaProjectile",
    "playSpecialEffectOnFirstOne", "finishMainEffectsBeforePlay", "playEffectOnHitPoint",
    "setMeAsParent", "linkSource", "useMuzzlePointOffset", "throwEffect",
    "initMovingEffectWithMainEffect", "useAbilityPlaybackSpeed", "enableOverloadEffect",
    "selectEffectOnGround", "useTargetAsMountPoint", "setAsHitEffectParent",
    "playChainEffectAndAudioAfterSelectTarget",
)


def _behaviour(component, data, resources):
    def keys(row, field):
        return [resources.prefab(key) for key in array(row, field) if key]

    effects = {role: items for field, role in _EVENTS.items() if (items := keys(data, field))}
    if data.get("_replaceHitEffectAfterFirstHit"):
        effects["onHitAfterFirst"] = keys(data, "_repalceEffectsWhenHit")
    if data.get("_replaceMainEffectWhenReach"):
        effects["replaceMainEffectWhenReach"] = True
        if key := data.get("_mainEffectToReplace"):
            effects["mainEffectToReplace"] = resources.prefab(key)
    if component == "SequenceEffectBehaviour":
        effects["hitGroups"] = [keys(group, "effectsWhenHit") for group in array(data, "_effectGroups")]
        effects["startIndex"] = data["_effectGroupStartIndex"]
        if alias := data["_customAbilityAlias"]:
            effects["ability"] = alias

    for field in ("specialHitEffect", "lineEffectKey", "harpoonEffect", "castEffect", "effectKey",
                  "movingEffectsWhenReached", "overwritedMainEffectAfterFirstHit",
                  "coolDownReadyEffectOnProjectilePos"):
        if data.get("_" + field):
            effects[field] = resources.prefab(data["_" + field])
    if not component.endswith("Projectile") and data.get("_mainEffect"):
        effects["main"] = resources.prefab(data["_mainEffect"])
    if key := data.get("_projectileKey"):
        effects["projectileKey"] = resources.projectile(key)
    effects.update(buff_effects(data, resources))
    if component == "AttachToTarget" and data.get("_attachToMountPoint"):
        effects["mount"] = mount_point(data["_mountPointType"])
        if data.get("_ignoreMountPointHeight"):
            effects["ignoreMountPointHeight"] = True
    if data.get("_forceUseTargetMountPoint"):
        effects["forceUseTargetMountPoint"] = True
    if effects:
        effects.update({flag: True for flag in _FLAGS if data.get("_" + flag)})
        if "_linkSourceMountPoint" in data:
            effects["linkSourceMountPoint"] = mount_point(data["_linkSourceMountPoint"])
        if "_adjustRangeEffectOffset" in data:
            effects["adjustRangeEffectOffset"] = data["_adjustRangeEffectOffset"]
    return effects


def _binding(rows, resources):
    binding = {}
    extra = []
    for row in rows:
        component, data = row["component"], row["value"]
        if component.endswith("Projectile") and data.get("_mainEffect"):
            binding["main"] = resources.prefab(data["_mainEffect"])
            if data.get("_clearMainEffectWhenReached"):
                binding["clearMainEffectWhenReached"] = True
        effects = _behaviour(component, data, resources)
        if not effects:
            continue
        if component == "EffectBehaviour" and not binding.keys() & effects.keys():
            binding.update(effects)
        else:
            extra.append({"component": component, **effects})
    if extra:
        binding["behaviours"] = extra
    return binding


def read_projectiles(root, resources):
    path, = (root / "battle/prefabs").glob("[[]uc[]]projectiles.*.ab")
    scripts = bundles.script_names(root)
    visited, result = set(), {}
    # A projectile can launch another one on hit.
    while keys := resources.projectiles - visited:
        visited.update(keys)
        roots = keys | {key + "_graphic" for key in keys}
        rows = defaultdict(list)
        for row in bundles.components(path, scripts, roots):
            rows[row["path"].partition("/")[0]].append(row)
        for key in sorted(keys):
            # The combined and split projectile prefabs are alternative delivery paths.
            if components := rows.get(key) or rows.get(key + "_graphic"):
                result[key] = _binding(components, resources)
    return dict(sorted(result.items()))
