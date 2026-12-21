"""Keep the provenance of Buff and action FX, including conditional sub-actions."""

import json

from fx.emitters import EVENTS

_EFFECT_FIELDS = {
    "CreateEffect": "_effectKey",
    "CreateLineEffect": "_effectKey",
    "CreateEffectHookProjectileEffect": "_effectKey",
    "CreateCameraEffect": "_effectKey",
    "BlockDamage": "_specifyBlockEffect",
    "AOEDamage": "_hitEffectKey",
}
_PROJECTILE_ACTIONS = {
    "EmitProjectile", "EmitProjectileUseAbilitySelector", "EmitProjectileToTileUseSelector",
    "EmitDirectionalMapEdgeProjectileVolley",
}


def _walk(value, path=""):
    if isinstance(value, list):
        for i, item in enumerate(value):
            yield from _walk(item, f"{path}[{i}]")
    elif isinstance(value, dict):
        if "buffKey" in value and "templateKey" in value:
            yield path, value
            return
        if "$type" in value:
            yield path, value
        for key, item in value.items():
            if key == "Array":
                yield from _walk(item, path)
            elif isinstance(item, (dict, list)):
                yield from _walk(item, f"{path}.{key}" if path else key)


def _buff(data, resources, ancestors=()):
    if not data.get("buffKey"):
        return
    key = None if data.get("loadFromDB") else data["templateKey"]
    if key and key not in resources.templates:
        resources.unresolved.add(f"{data['buffKey']}: missing template {key}")
    template = resources.templates.get(key, {})
    identity = {"buffKey": data["buffKey"]}
    if key and key != data["buffKey"]:
        identity["templateKey"] = key

    if not data.get("loadFromDB") and (override := data.get("overrideEffectKey")):
        yield {**identity, "source": "overrideEffectKey", "prefab": resources.prefab(override)}
    elif default := template.get("effectKey"):
        yield {**identity, "source": "effectKey", "prefab": resources.prefab(default)}

    # These are named inputs to the program, not additional effects on buff installation.
    board = data.get("blackboard") or []
    for item in board["Array"] if isinstance(board, dict) else board:
        value = item.get("valueStr")
        if value and item["key"] == "effect":
            yield {**identity, "source": "blackboard.effect", "prefab": resources.prefab(value)}
        if value and item["key"] in ("projectile", "next_projectile_key", "default_projectile_key"):
            yield {**identity, "source": "blackboard." + item["key"], "projectileKey": resources.projectile(value)}

    # Some templates create another instance of themselves.
    if key in ancestors:
        return
    for item in template.get("eventToActions", {}).get("_items", {}).get("Array", []):
        for effect in _actions(item["value"], resources, (*ancestors, key)):
            yield {**identity, "eventKey": item["key"], **effect}


def _actions(program, resources, ancestors=()):
    nodes = json.loads(program["SerializedState"] or "[]")
    for path, node in _walk(nodes):
        if "$type" not in node:
            continue
        kind = node["$type"].rsplit("+", 1)[-1]
        action = {"actionPath": path, "action": kind}
        for key in ("_buffOwner", "_targetType", "_sourceType"):
            if node.get(key):
                action[key[1:]] = node[key]
        if (field := _EFFECT_FIELDS.get(kind)) and node.get(field):
            yield {**action, "prefab": resources.prefab(node[field])}
        if kind in _PROJECTILE_ACTIONS and node.get("_projectileKey"):
            yield {**action, "projectileKey": resources.projectile(node["_projectileKey"])}
        if kind == "EnsureBlackboardDefaultValue":
            for item in node["_defaultSettings"]:
                if item["key"] == "effect" and item.get("valStr"):
                    yield {**action, "source": "blackboard.effect", "prefab": resources.prefab(item["valStr"])}
        for field, value in node.items():
            if "buff" not in field.lower() or not isinstance(value, (dict, list)):
                continue
            for source, child in _walk(value, field):
                if "buffKey" not in child:
                    continue
                if kind == "CreateBuffWithOverrideEffect":
                    child = {**child, "overrideEffectKey": node["_effectKey"]}
                for effect in _buff(child, resources, ancestors):
                    yield {**action, "field": source, "child": effect}


def buff_effects(data, resources):
    buffs, actions = [], []
    for field, value in data.items():
        if not isinstance(value, dict):
            continue
        if "SerializedState" in value:
            for effect in _actions(value, resources):
                actions.append({"program": field, **effect})
        elif "buff" in field.lower() or field == "_actionController":
            for path, buff in _walk(value, field):
                if "buffKey" in buff:
                    for effect in _buff(buff, resources):
                        buffs.append({"field": path, **effect})
    if not buffs and not actions:
        return {}
    binding = {}
    if buffs:
        binding["buffs"] = buffs
    if actions:
        binding["actions"] = actions
    for key in ("runActionOnEvent", "startEvent", "endEvent"):
        if "_" + key in data:
            binding[key] = EVENTS[data["_" + key]]
    for key in ("extraCondition", "selfOption"):
        if "_" + key in data:
            binding[key] = data["_" + key]
    return binding
