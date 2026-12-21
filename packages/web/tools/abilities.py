"""Locate the native abilities selected by Content actions and variants."""

# These extra abilities have their own execution, outside the mode's normal attack.
EXTRA_ACTIONS = {
    "char_1023_ghost2": ("skchr_ghost2_1/ExchangeHp", "specter-the-unchained/exchange"),
    "char_4047_pianst": ("skchr_pianst_2/FinalAttack", "czerny/final-attack"),
}
EVENTS = {
    "char_4037_demetr": {
        "FLIGHT": "skchr_demetr_3/FlyToTarget",
        "RETURN": "skchr_demetr_3/RespawnEnd",
    },
    "char_4145_ulpia": {"RETURN": "skchr_ulpia_3/RespawnEnd"},
}


# Resolve non-equivalent abilities by the choice made in Content, before mapping animation keys.
BRANCHES = {
    "char_1034_jesca2": ({"S3", "S3[D]"}, "byAction", {
        "ExtraBomb": "jessica-the-liberated/extra-bomb",
        "S3Attack": "jessica-the-liberated/s3-attack",
    }),
    "char_2025_shu": ({"S3"}, "byVariant", {"Attack": "ATTACK", "Heal": "HEAL"}),
    "char_4193_lemuen": ({"S2"}, "byVariant", {"Aim": "AIM", "Normal": "NORMAL"}),
    "char_4207_branch": ({"S2"}, "byAction", {
        "FirstAttack": "branch/s2-opening", "AbilityName": "branch/s2-group",
    }),
    "char_420_flamtl": ({"S3"}, "byVariant", {
        "Attack": "ATTACK", "Attack_T1": "COUNTER", "Attack_T1+": "COUNTER",
    }),
    "char_427_vigil": ({"S3"}, "byVariant", {"Attack_A": "A", "Attack_B": "B", "Attack_C": "C"}),
    "char_4211_snhunt": ({"Default"}, "byVariant", {
        "Attack": "ATTACK", "ReloadAttack": "RELOAD_ATTACK", "Reload": "RELOAD",
    }),
}

# Content action IDs that differ from the EnemySkill on the prefab.
SKILLS = {
    "take-off": "TakeOff",
    "switch-mode-trigger": "SwitchModeTrigger",
    "start-run": "StartRun",
    "sky-projectile": "SkyProjectile",
    "execute-shell": "1",
    "split": "0",
    "cross-attack": "CrossAttack",
    "cross-bomb": "CrossBomb",
    "polluted-ranged-attack": "PollutedRangedAtk",
    "death-eye": "DeathEye",
    "remnant-drummer/pulse": "aoeAttack",
    "remnant-hornist/double-shot": "attackTwoTarget",
    "sanctuary-swordsman/forever-enhance": "ForeverEnhance",
}
VARIANTS = {
    "translate": {"AVENGER": "ChangeToB", "GHOST": "ChangeToC", "CASTER": "ChangeToD"},
    "ensemble": {"PassionSkill": "PassionSkill", "DepassionSkill": "DepassionSkill"},
}
REPLACEMENTS = {"PowerAttack", "StunAttack", "stuncombat", "jesselton/charged-strike"}
ARMOR_HANDS = {"enemy_9014_acstma", "enemy_9015_acstmb"}
ARMED_SPRINGS = {"enemy_9019_actrpb", "enemy_9020_actrpc"}
TRANSITIONS = {
    "enemy_10116_ymgtop": {"M1": "BeginAnim", "Default": "EndAnim"},
    "enemy_9007_acelem": {"Parasitic": "Anim", "Default": "Reborn"},
}


def name(row):
    return row["path"].rsplit("/", 1)[-1]


def ability_at(rows, path):
    row, = (r for r in rows if r["path"] == path and "_animKey" in r["value"])
    return row


def fields(**items):
    return {key: value for key, value in items.items() if value is not None and value != ""}


class Prefab:
    def __init__(self, rows):
        self.rows = rows
        self.objects = {r["id"]: r for r in rows}

    def resolve(self, pointer):
        if pointer["m_FileID"] == 0:
            return self.objects.get(pointer["m_PathID"])

    def attached(self, row, component):
        return next((other["value"] for other in self.rows
                     if other["owner"] == row["owner"] and other["component"] == component), None)

    def children(self, row):
        data = row["value"]
        if "_abilities" in data:
            pointers = data["_abilities"]["Array"]
        elif "_abilityConfigs" in data:
            pointers = [config["_ability"] for config in data["_abilityConfigs"]["Array"]]
        else:
            raise ValueError(f"Expected ability group: {row['path']}")
        children = [self.resolve(p) for p in pointers]
        if None in children:
            raise ValueError(f"Unresolved ability in {row['path']}")
        return children

    def operator_branches(self, key, mode, ability):
        group = BRANCHES.get(key)
        if not group or mode not in group[0]:
            return None
        if not ability:
            raise ValueError(f"Missing attack group: {key} {mode}")
        _, selector, names = group
        children = self.children(ability)
        labels = [name(child) for child in children]
        if set(labels) != set(names):
            raise ValueError(f"Unmapped attack branches: {ability['path']} {labels}")
        if key == "char_427_vigil" and (not ability["value"]["_selectAbilitySequentially"] or labels != list(names)):
            raise ValueError(f"Unexpected ability sequence: {ability['path']}")
        return selector, [(names[label], child) for label, child in zip(labels, children)]


class EnemyPrefab(Prefab):
    def __init__(self, rows):
        super().__init__(rows)
        self.root, = (r["value"] for r in rows if "_modes" in r["value"])
        self.modes = [self.resolve(p) for p in self.root["_modes"]["Array"]]
        self.common = [self.resolve(p) for p in self.root["_commonAbilities"]["Array"]]

    def abilities(self, mode):
        skills = {name(r).lower(): r for r in self.common if r}
        for skill in self.rows:
            if skill["component"] != "EnemySkill":
                continue
            if any(skill["path"].startswith(m["path"] + "/") and m != mode for m in self.modes):
                continue
            skills.setdefault(name(skill).lower(), skill)
            for ability in self.rows:
                if ability["owner"] == skill["owner"] and any(
                    k in ability["value"] for k in ("_animKey", "_abilities", "_abilityConfigs")
                ):
                    skills[name(skill).lower()] = ability
        return skills

    def actions(self, mode, entry):
        data = mode["value"]
        prefab = entry["prefab"]
        skills = self.abilities(mode)
        if prefab == "enemy_9029_acfnc" and name(mode) == "Default":
            # Ordinary armor is cast by the half-HP talent, outside the skill list.
            summon, = (r for r in self.rows if r["path"].endswith("/Talents/Armor/SummonArmor")
                       and r["component"] == "EmptyAnimatedAbility")
            skills["sksummonarmor"] = summon
        transition = TRANSITIONS.get(prefab, {}).get(name(mode))
        if transition:
            for pointer in data["_generalAbilities"]["Array"]:
                ability = self.resolve(pointer)
                if ability:
                    skills[name(ability).lower()] = ability
        attack = self.resolve(data["_attack"])
        combat = self.resolve(data["_combat"])

        actions, variants = {}, {}

        def bind(table, key, ability):
            if ability:
                if key in table and table[key] != ability:
                    raise ValueError(f"Conflicting branch: {mode['path']} {key}")
                table[key] = ability

        for action in entry["actions"]:
            key = action["id"]
            if action["normal"]:
                ability = (combat or attack) if action["combat"] else (attack or combat)
                if not ability:
                    continue
                if prefab == "enemy_2008_flking" and ability["component"] == "AbilityRandomGroup":
                    children = self.children(ability)
                    if {name(child) for child in children} != {"Combat1", "Combat2"}:
                        raise ValueError(f"Unmapped combat branches: {ability['path']}")
                    for child in children:
                        bind(variants, name(child), child)
                    continue
                if prefab == "enemy_10162_mnctpt" and ability["component"] == "AbilitySelectableGroup":
                    # Only the Normal volley is available without the fountain effect.
                    ability, = (child for child in self.children(ability) if name(child) == "Normal")
                bind(actions, key, ability)
            elif prefab in ARMOR_HANDS and key in {"BornAnim", "Launch"}:
                bind(actions, key, skills.get("2" if key == "BornAnim" else "1"))
            elif key in VARIANTS:
                for variant, skill in VARIANTS[key].items():
                    bind(variants, variant, skills.get(skill.lower()))
            else:
                bind(actions, key, skills.get(SKILLS.get(key, key).lower()))

        skill = entry.get("skill")
        if skill in REPLACEMENTS or (skill == "1" and prefab in ARMED_SPRINGS):
            source = skill
            if skill == "jesselton/charged-strike":
                source = "ArmorPiercing" if name(mode) == "R" else "IronSandStorm"
            bind(variants, skill, skills[source.lower()])

        return actions, variants, skills[transition.lower()] if transition else None
