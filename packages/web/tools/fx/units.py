"""Link native visual effects to unit modes, registered actions and skill slots."""

from collections import defaultdict

from abilities import EVENTS, EXTRA_ACTIONS, EnemyPrefab, Prefab, ability_at, fields, name
from fx.buffs import buff_effects
from fx.emitters import array, emitter, extra_effects
from fx.mounts import launch_mounts

FX_ACTIONS = {
    **EXTRA_ACTIONS,
    "char_206_gnosis": ("skchr_gnosis_3/FinalAttack", "gnosis/final-attack"),
}


class Resources:
    def __init__(self, templates):
        self.templates = templates
        self.prefabs = set()
        self.projectiles = set()
        self.unresolved = set()

    def prefab(self, key):
        if key:
            key = key.lower()
            self.prefabs.add(key)
            return key

    def projectile(self, key):
        if key:
            self.projectiles.add(key)
            return key


def _projectiles(data, resources):
    keys = {}
    for key in ("projectileKey", "additionalProjectile", "duoProjectileKey", "exProjectileKey",
                "mergeProjectileKey", "secondProjectileKey", "leftProjectile", "rightProjectile",
                "upProjectile", "downProjectile", "sameGridBanProjectileKey"):
        if value := data.get("_" + key):
            keys[key] = resources.projectile(value)
    for key in ("additionalProjectiles", "extraProjectileKeys", "funnelProjectileKeys",
                "cruiseProjectileKeys"):
        if values := array(data, "_" + key):
            keys[key] = [resources.projectile(v) for v in values]
    if keys:
        keys.update(launch_mounts(data))
    return keys


def _effects(row, resources):
    component, data = row["component"], row["value"]
    if "_castEffects" in data:
        return emitter(component, data, resources)

    result = _projectiles(data, resources)
    result.update(extra_effects(component, data, resources))
    result.update(buff_effects(data, resources))
    if component == "ActiveBuffAbility" and result.get("buffs") and data["_selector"]["m_PathID"]:
        result["hasSelector"] = True
    if result:
        return {"component": component, **result}


class UnitEffects:
    def __init__(self, prefab, resources):
        self.prefab = prefab
        self.resources = resources
        self.components = defaultdict(list)
        self.paths = {}
        self.bound = set()
        for row in prefab.rows:
            owner = row["owner"]
            self.paths[owner] = row["path"]
            if effects := _effects(row, resources):
                self.components[owner].append(effects)

    def trigger(self, config):
        trigger = self.prefab.resolve(config["_trigger"])
        if not trigger:
            raise ValueError("Unresolved ability trigger")
        result = {"component": trigger["component"]}
        for key in ("alwaysUseTrigger", "useInputTarget", "checkInputTargetInTrigger"):
            if config["_" + key]:
                result[key] = True
        selector = self.prefab.attached(trigger, "AdvancedSelectorWithEnemyOptions")
        if selector:
            if selector["_filterByEnemiesKey"]:
                result.update(enemyKey=selector["_enemyKey"], filterEnemyKeyMode=selector["_filterEnemyKeyMode"])
            if selector["_filterByEnemiesMode"]:
                result["enemyMode"] = selector["_enemyMode"]
        return result

    def ability(self, row):
        if not row:
            return {}
        owner = row["owner"]
        self.bound.add(owner)
        binding = fields(effects=self.components.get(owner))
        data = row["value"]
        if "_abilities" in data or "_abilityConfigs" in data:
            children = self.prefab.children(row)
        elif "_wrappedAbilities" in data:
            children = [self.prefab.resolve(p) for p in array(data, "_wrappedAbilities")]
        else:
            return binding
        # Sequence and selector positions matter even for a child with no visual output.
        parts = [self.ability(child) for child in children]
        if any(parts):
            binding["group"] = row["component"]
            for part, config in zip(parts, array(data, "_abilityConfigs")):
                part["trigger"] = self.trigger(config)
            binding["children"] = [dict(node=name(child), **part) if child else {}
                                   for child, part in zip(children, parts)]
        return binding

    def remaining(self):
        # These nodes require a separate state or event selection. They never play on entry.
        nodes = []
        for owner, effects in self.components.items():
            if owner not in self.bound:
                path = self.paths[owner].partition("/")[2]
                nodes.append({"node": path, "effects": effects})
        return sorted(nodes, key=lambda item: item["node"])

    def unit(self, root, modes):
        default = name(self.prefab.resolve(array(root, "_modes")[0]))
        return fields(
            default=default if modes and default != "Default" else None,
            start=self.resources.prefab(root.get("_startEffect")),
            onlyPlayStartEffectOnce=True if root.get("_onlyPlayStartEffectOnce") else None,
            dead=self.resources.prefab(root.get("_deadEffect")),
            modes=modes or None, nodes=self.remaining() or None,
        )

    def mode(self, mode):
        data = mode["value"]
        return fields(start=self.resources.prefab(data.get("_overrideStartEffect")),
                      dead=self.resources.prefab(data.get("_overrideDeadEffect")))


def _skill(key, skill, rows, resources):
    fx = UnitEffects(Prefab(rows), resources)
    root = next(r for r in rows if "_playSkillBeginAnim" in r["value"])
    ability = next((r for r in rows if r["owner"] == root["owner"] and
                    ("_abilities" in r["value"] or "_abilityConfigs" in r["value"]
                     or "_wrappedAbilities" in r["value"])), root)
    result = fx.ability(ability)
    if skill == "skchr_vvana_1":
        variants = {"S1_Attack": "CHARGED", "S1_Attack2": skill}
        for child in result["children"]:
            child["variant"] = variants[child["node"]]
    if key in FX_ACTIONS:
        path, action = FX_ACTIONS[key]
        if path.partition("/")[0] == skill and (effects := fx.ability(ability_at(rows, path))):
            result["actions"] = {action: effects}
    for event, path in EVENTS.get(key, {}).items():
        if path.partition("/")[0] == skill and (effects := fx.ability(ability_at(rows, path))):
            result.setdefault("events", {})[event] = effects
    if nodes := fx.remaining():
        result["nodes"] = nodes
    return result


def operator(key, rows, equipped, skills, resources):
    prefab = Prefab(rows)
    fx = UnitEffects(prefab, resources)
    root, = (r["value"] for r in rows if r["component"] == "Character")
    modes = {}
    for pointer in array(root, "_modes"):
        mode = prefab.resolve(pointer)
        binding = fx.mode(mode)
        attack = prefab.resolve(mode["value"]["_attack"])
        group = prefab.operator_branches(key, name(mode), attack)
        if group:
            selector, choices = group
            branches = {}
            for label, row in choices:
                effects = fx.ability(row)
                if label in branches and effects != branches[label]:
                    resources.unresolved.add(f"{mode['path']}: ambiguous {selector}.{label}")
                branches.setdefault(label, effects)
            binding["attack"] = {selector: branches}
        elif effects := fx.ability(attack):
            binding["attack"] = effects
        combat = prefab.resolve(mode["value"]["_combat"])
        if combat and combat != attack and (effects := fx.ability(combat)):
            binding["combat"] = effects
        if binding:
            modes[name(mode)] = binding

    result = fx.unit(root, modes)
    result["skills"] = {
        skill: _skill(key, skill, skills[source], resources)
        for skill, source in equipped.items()
    }
    return result


def enemy(rows, entry, resources):
    prefab = EnemyPrefab(rows)
    fx = UnitEffects(prefab, resources)
    modes = {}
    for mode in prefab.modes:
        binding = fx.mode(mode)
        actions, variants, transition = prefab.actions(mode, entry)
        for key, choices in (("actions", actions), ("variants", variants)):
            if choices:
                binding[key] = {label: fx.ability(row) for label, row in choices.items()}
        if effects := fx.ability(transition):
            binding["transition"] = effects
        if binding:
            modes[name(mode)] = binding
    return fx.unit(prefab.root, modes)
