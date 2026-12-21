"""Compile ability emitter options without choosing a direction or replaying battle rules."""

from abilities import fields

# AbilityStandard.Event and UberEffectEmitter.EffectOptions.DirectionType.
EVENTS = {
    0: "ON_ATTACHED",
    1: "ON_DETACHED",
    2: "ON_CAST_START",
    3: "ON_CAST_END",
    4: "ON_SPELL_ON",
    5: "ON_SPELL_END",
    6: "ON_ATTACK_FINISH",
    7: "ON_ATTACK_CHECK_POINT",
    8: "ON_OVERLOAD",
}
DIRECTIONS = {
    0: "NONE",
    1: "L_OR_R",
    2: "U_OR_D",
    3: "FOUR_DIR",
    4: "UD_OR_LR",
    5: "FOUR_DIR_FIXED",
}


def array(data, key):
    return data[key]["Array"] if key in data else []


def _option(row, resources):
    keys = [resources.prefab(key) for key in array(row, "_effects")]
    direction = DIRECTIONS[row["_directionType"]]
    if direction == "NONE":
        if any(keys[1:]):
            raise ValueError(f"Unexpected undirected effect slots: {keys}")
        result = {"prefab": keys[0]} if keys and keys[0] else {}
    else:
        # Empty slots in a directional array have a position of their own.
        result = {"direction": direction, "slots": keys} if any(keys) else {}
    if not result:
        return None
    if "_oneshot" in row:
        result["oneshot"] = bool(row["_oneshot"])
    for key in ("startEvent", "endEvent"):
        if "_" + key in row:
            result[key] = EVENTS[row["_" + key]]
    for key in ("onlyOnce", "useFourDirectionalFace", "useOwnerToTargetDirection",
                "playIfNotInputTarget", "playOnlyIfInputTarget", "useInputPos", "onlyAttachOnDummy"):
        if row.get("_" + key):
            result[key] = True
    if row.get("_delayIfFirstAttack"):
        result["delayIfFirstAttack"] = row["_delayIfFirstAttack"]
    if row.get("_hookEffectAfterFirstAttack"):
        result["afterFirstAttack"] = resources.prefab(row["_hookEffectAfterFirstAttack"])
    return result


def _options(rows, resources):
    return [option for row in rows if (option := _option(row, resources))]


def emitter(component, data, resources):
    result = {}
    for key in ("cast", "hit", "attach", "inputTarget", "castTarget"):
        if options := _options(array(data, "_" + key + "Effects"), resources):
            result[key] = options

    for key in ("hitGroups", "castGroups", "chargeEffectGroups", "chargeCastGroups",
                "mergedChargeEffectGroups", "mergedChargeCastGroups"):
        groups = array(data, "_" + key)
        if groups:
            result[key] = [_options(array(group, "effects"), resources) for group in groups]

    if replacements := array(data, "_replaceGroup"):
        result["sourceAnimKey"] = data["_sourceAnimKey"]
        result["loopType"] = {0: "LOOP", 1: "RANDOM"}[data["_loopType"]]
        result["replacements"] = [
            {"anim": group["anim"], "options": _options(array(group, "effectOptions"), resources)}
            for group in replacements
        ]

    if not result:
        return None
    for key in ("convertCastEndToAttachFinish", "recalculatePlaybackSpeed", "useRandomHitEffect",
                "useLoopHitEffect", "keepBaseHitEffect", "oncePerTarget", "isExEffectEmitter"):
        if data.get("_" + key):
            result[key] = True
    for key in ("_activeMode", "_mergeSize"):
        if key in data:
            result[key[1:]] = data[key]
    if "_chargeEffectStartEvent" in data:
        result["chargeEffectStartEvent"] = EVENTS[data["_chargeEffectStartEvent"]]
    if component != "UberEffectEmitter":
        result["component"] = component
    return result


def extra_effects(component, data, resources):
    result = {}
    if component == "ExtraAbilityPreloads":
        return result
    if component == "ReadyEnemySkillEffect" or component == "ReadySkillEffect":
        keys = [data["_effect"]] if "_effect" in data else array(data, "_effects")
        return fields(ready=[resources.prefab(k) for k in keys if k] or None,
                      stopBeforeCast=True if data["_stopBeforeCast"] else None)
    if component == "ChannelingEffectEmitter" and data["_effect"]:
        result["channel"] = {
            "prefab": resources.prefab(data["_effect"]),
            "startEvent": EVENTS[data["_playOnEvent"]],
            "endEvent": EVENTS[data["_stopOnEvent"]],
            "stopOnAttackFinished": bool(data["_stopOnAttackFinished"]),
        }
    if component.endswith("AuraAbility"):
        if keys := array(data, "_effects"):
            result["aura"] = [resources.prefab(key) for key in keys]
    if component in ("ManualTriggerRebornTalent", "RebornTalent"):
        if keys := array(data, "_effects"):
            result["reborn"] = [resources.prefab(key) for key in keys]
    if component == "FunnelEffectEmitter":
        for key in ("idle", "idleBack", "appear", "disappear", "overloadIdle"):
            if keys := array(data, "_" + key + "Effect"):
                result[key] = [resources.prefab(k) for k in keys]
    if component == "EndAnimEffectEmitter":
        result["end"] = [resources.prefab(k) for k in array(data, "_effectKeys")]
    if component == "EffectWhenPlayAnimation":
        result["animations"] = [
            {"anim": item["animationName"], "oneshot": bool(item["oneShot"]),
             "effects": [resources.prefab(k) for k in array(item, "effects")]}
            for item in array(data, "_animationEffectOptions")
        ]
    if component == "SpineEffectEmitter":
        result["presets"] = [
            fields(effect=_option(item, resources), world=bool(item["createAtWorldPos"]))
            for item in array(data, "_spineEffectPresets")
        ]
    if tile_effects := array(data, "_effectSettings"):
        result["tiles"] = [
            fields(threshold=item["castedTimeThreshold"], start=resources.prefab(item["startEffectKey"]),
                   prefab=resources.prefab(item["effectKey"]), end=resources.prefab(item["endEffectKey"]))
            for item in tile_effects if item["effectKey"] or item["startEffectKey"] or item["endEffectKey"]
        ]
    for key in ("lineEffect", "muzzleEffect", "tileEffect", "tileEffectKey", "hitEffectKey",
                "effectOnEliminatePos", "effectKey"):
        if data.get("_" + key):
            result[key] = resources.prefab(data["_" + key])
    for key in ("passengerEffects", "basicEffects"):
        if keys := array(data, "_" + key):
            result[key] = [resources.prefab(k) for k in keys]
    if "_modes" not in data and data.get("_startEffect"):
        result["start"] = resources.prefab(data["_startEffect"])
    if keys := array(data, "_beginEffect"):
        result["begin"] = [resources.prefab(k) for k in keys]
    if component == "AppearSkill" and data.get("_overrideStartEffect"):
        result["overrideStart"] = resources.prefab(data["_overrideStartEffect"])
    return result
