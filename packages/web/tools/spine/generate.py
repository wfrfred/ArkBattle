"""Compile the registered operators' default skin and ability bindings offline."""

import argparse
import json
import subprocess
from pathlib import Path

from animator import Animator
from bundles import read_bindings, read_switches

EXCEL = Path("assets/arknights-game-data/zh_CN/gamedata/excel")
OUTPUT = Path("assets/spine-bindings/operators.json")

# Integration selects these modes from battle facts independently of the equipped skill.
RUNTIME_MODES = {
    "char_1016_agoat2": {"S3_End"},
    "char_1023_ghost2": {"Stand", "S1"},
    "char_1040_blaze2": {"Reborn"},
    "char_4016_kazema": {"Stand"},
    "char_4037_demetr": {"S3_Resapwn", "S3_Restore"},
    "char_4047_pianst": {"Empty"},
    "char_4065_judge": {"S1_Charge"},
    "char_4098_vvana": {"S1", "S3_1", "S3_2"},
    "char_4133_logos": {"S3_End"},
    "char_4145_ulpia": {"S3_Respawn_A", "S3_Restore"},
    "char_4165_ctrail": {"S1", "S1_Landing", "S2", "S2_Landing"},
    "char_4179_monstr": {"S3_Reborn", "S3_Restore"},
    "char_4193_lemuen": {"S3_End"},
    "char_4222_taraxa": {"S1_FlyLoop", "S1_FlyEnd", "S2_FlyLoop", "S2_FlyEnd"},
    "char_426_billro": {"S1", "S1_Enhance", "S2", "S2_Enhance", "S3", "S3_Enhance"},
}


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


def prefab_key(slot, skill_table):
    if slot["overridePrefabKey"]:
        return slot["overridePrefabKey"]
    skill = slot["skillId"]
    key, = {level["prefabId"] or skill for level in skill_table[skill]["levels"]}
    return key


def roster(skill_table):
    ids = subprocess.check_output([
        "node", "--input-type=module", "-e",
        'import {operatorFactories} from "arkbattle/content/operators/catalog.js";'
        'console.log(JSON.stringify([...operatorFactories.keys()]));',
    ])
    characters = json.loads((EXCEL / "character_table.json").read_bytes())
    characters.update(json.loads((EXCEL / "char_patch_table.json").read_bytes())["patchChars"])
    return {
        key: {s["skillId"]: prefab_key(s, skill_table)
              for s in characters[key]["skills"]}
        for key in sorted(json.loads(ids))
    }


def fields(**items):
    return {key: value for key, value in items.items() if value is not None and value != ""}


def walk(value):
    if isinstance(value, dict):
        yield value
        for child in value.values():
            yield from walk(child)
    elif isinstance(value, list):
        for child in value:
            yield from walk(child)


def mode_nodes(actions, direction):
    for node in actions:
        condition = node.get("_conditionNode", {})
        kind = node["$type"].rsplit("+", 1)[-1]
        if kind == "AlwaysExecuteNodeList":
            for group in node["_nodes"]:
                yield from mode_nodes(group, direction)
        elif kind == "SwitchDirection" and not node["_useCustomDirection"]:
            yield from mode_nodes(node[f"_{direction.lower()}Nodes"], direction)
        elif kind == "ModifyAnimatorHookerReplacePair":
            yield node
        elif kind == "SwitchMode":
            if not node["_restoreDefault"]:
                yield node
        elif ((condition.get("$type", "").endswith("+CheckCharacterDefaultDirection")
               and not condition["_useBB"]) or
              (condition.get("$type", "").endswith("+CheckFaceDirection")
               and condition["_target"] == "BUFF_OWNER")):
            branch = "_succeedNodes" if condition["_direction"] == direction else "_failNodes"
            yield from mode_nodes(node.get(branch, []), direction)
        elif any(n.get("$type", "").endswith("+SwitchMode") for n in walk(node)):
            # Conditional modes depend on battle state which is absent from the asset manifest.
            yield None


def mode_index(rows, root, templates, direction, defaults, replacements):
    indices = set()
    wrapped = {
        pointer["m_PathID"]
        for row in rows if row["component"] == "ActiveAbilityWrapper"
        for pointer in row["value"]["_wrappedAbilities"]["Array"]
        if pointer["m_FileID"] == 0
    }
    for row in rows:
        data = row["value"]
        if data.get("_switchToMode", -1) >= 0:
            indices.add(data["_switchToMode"])
        if row["component"] == "BuffAfterSkill":
            continue
        if (row["component"] == "PassiveBuffAbility" and row["id"] not in wrapped and
                not (root["component"] == "PassiveSkill" and root["owner"] == row["owner"])):
            continue
        if row["component"] == "GlobalAuraAbility":
            data = data.get("_passiveBuffs")
        for buff in walk(data):
            actions = templates.get(buff.get("templateKey"))
            if not actions:
                continue
            for node in mode_nodes(actions, direction):
                if node is None:
                    indices.add(None)
                elif "_replaceAnimPairs" in node:
                    pairs = replacements.setdefault((node["_modeIndex"], direction), {})
                    for pair in node["_replaceAnimPairs"]:
                        pairs[pair["fromAnimKey"]] = pair["toAnimKey"]
                elif node["_loadModeFromBlackboard"]:
                    mode, = {entry["value"] for entry in buff["blackboard"]["Array"]
                             if entry["key"].lower() == "mode"} or {defaults}
                    if mode is None and buff["templateKey"] in {
                        "switch_mode_restart_fsm", "switch_mode_restart_fsm_if_alive"
                    }:
                        mode = node["_modeIndex"]
                    indices.add(mode)
                else:
                    indices.add(node["_modeIndex"])
    if len(indices) == 1 and None not in indices:
        return int(indices.pop())
    return None


def directional(resolve):
    default_pose, default_animation = resolve("RIGHT")
    pose, animation = dict(default_pose), dict(default_animation)
    for direction in ("DOWN", "UP"):
        other_pose, other_animation = resolve(direction)
        if other_pose != default_pose:
            pose[direction.lower()] = other_pose
        if other_animation != default_animation:
            animation[direction.lower()] = other_animation
    return pose, animation


def channel_clips(channel, direction, clip):
    override = channel.get(f"_override{direction.title()}Animation")
    values = channel[f"_{direction.lower()}"] if override else channel["_default"]
    return fields(begin=clip(values["beginAnim"]), body=clip(values["loopAnim"]),
                  end=clip(values["endAnim"]))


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

    def animation(self, row, direction, clip):
        if not row:
            return {}
        data = row["value"]
        if "_abilities" in data or "_abilityConfigs" in data:
            choices = [self.animation(child, direction, clip) for child in self.children(row)]
            if row["component"] == "AbilityParallelGroup":
                choices = [choice for choice in choices if choice != {}]
            if not choices:
                return {}
            if all(x == choices[0] for x in choices):
                return choices[0]
            if row["component"] == "AbilityRandomGroup" and all(choices):
                return {"variants": choices}
            return None
        side = direction.lower()
        body = data.get(f"_{side}AnimKey") or data.get("_animKey")
        end = data.get(f"_{side}EndAnimKey") or data.get("_endAnimKey")
        part = self.attached(row, "ThreePartOneshotAnimation")
        if part:
            override = part.get(f"_{side}", {}) if part.get(f"_override{side.title()}Animation") else {}
            return fields(
                begin=clip(override.get("beginAnim") or part["_beginAnim"]),
                body=clip(override.get("oneshotAnim") or part["_oneshotAnim"]),
                end=clip(override.get("endAnim") or part["_endAnim"] or end),
            )
        return fields(body=clip(body), end=clip(end))

    def strike(self, ability, direction, clip):
        channel = self.attached(ability, "ThreePartChannelingAnimation") if ability else None
        if channel:
            return {"channel": channel_clips(channel, direction, clip)}
        attack = self.animation(ability, direction, clip)
        if attack is None:
            raise ValueError(f"Unmapped attack group: {ability['path']}")
        if attack.get("end") == clip("Idle"):
            attack.pop("end", None)
        return attack

    def cast(self, row, direction, clip):
        if row["component"] == "AbilitySequenceGroup":
            return [part for child in self.children(row) for part in self.cast(child, direction, clip)]
        attack = self.animation(row, direction, clip)
        if attack is None or "variants" in attack:
            raise ValueError(f"Unmapped cast group: {row['path']}")
        return [attack] if "body" in attack else []

    def skill(self, operator, templates, defaults):
        names = operator.names
        root, = (r for r in self.rows if "_playSkillBeginAnim" in r["value"])
        data = root["value"]
        attack_driven = (root["component"] in {"ReplacementSkill", "ReplacementSkillFixed", "ReplacementSkillAsAttack"} or
                         self.attached(root, "ThreePartOneshotAnimation") is not None)
        base = data["_defaultModeIndex"]
        channel = self.attached(root, "ThreePartChannelingAnimation")
        children = [r["value"] for r in self.rows
                    if r["owner"] != root["owner"] and r["component"] == "ThreePartChannelingAnimation"]
        abilities = [r for r in self.rows if r["owner"] == root["owner"] and
                     any(k in r["value"] for k in ("_animKey", "_abilities", "_abilityConfigs"))]

        def resolve(direction):
            mode = mode_index(self.rows, root, templates, direction, defaults, operator.overrides)
            mode_count = len(names)
            if base >= mode_count or (mode is not None and not 0 <= mode < mode_count):
                raise ValueError((root["path"], mode))
            opening = data["_beginAnimDown"] if direction == "DOWN" else ""
            passive = root["component"] == "PassiveSkill"
            initial = mode if passive and mode is not None else max(base, 0)
            active = None if passive else mode
            pose = fields(base=names[initial] if initial else None,
                          active=names[active] if active is not None else None)
            clip = operator.mode_keys(active if active is not None else initial, direction).get
            binding = {}
            if data["_playSkillBeginAnim"]:
                binding = fields(begin=clip(opening or data["_beginAnim"]))
            if root["path"] == "skchr_vvana_1":
                attacks = {r["path"].rsplit("/", 1)[-1]: r
                           for r in self.rows if r["component"] == "MultiMeleeAttack"}
                s1 = operator.mode_keys(names.index("S1"), direction)
                binding["attack"] = self.strike(attacks["S1_Attack2"], direction, clip)
                binding["attackByMode"] = {"S1": self.strike(attacks["S1_Attack"], direction, s1.get)}
            elif root["path"] == "skchr_judge_1":
                charged = names.index("S1_Charge")
                binding["attack"] = self.strike(abilities[0], direction, clip)
                binding["attackByMode"] = {"S1_Charge": operator.bind(charged, None)[1]["attack"]}
            elif attack_driven:
                if len(abilities) != 1:
                    raise ValueError(f"Unmapped replacement attack: {root['path']}")
                if channel:
                    binding["attack"] = {"channel": channel_clips(channel, direction, clip)}
                else:
                    attack = self.animation(abilities[0], direction, clip)
                    if attack is None:
                        raise ValueError(f"Unmapped replacement attack: {root['path']}")
                    binding["attack"] = attack
            else:
                sequence = [part for ability in abilities for part in self.cast(ability, direction, clip)]
                if sequence:
                    binding["cast"] = sequence
                if channel:
                    binding["channel"] = channel_clips(channel, direction, clip)
                elif len(children) == 1 and not sequence:
                    binding["channel"] = channel_clips(children[0], direction, clip)
                elif children and root["path"] == "skchr_glady_3":
                    final, = (r for r in self.rows if r["path"].endswith("/FinalAttack") and
                              r["component"] == "ThreePartChannelingAnimation")
                    operator.extra_actions[(active, direction)] = {
                        "gladiia/s3-net": {"channel": channel_clips(final["value"], direction, clip)},
                    }
                elif children:
                    raise ValueError(f"Unmapped channel in cast sequence: {root['path']}")
            return pose, binding

        return directional(resolve)


class Operator(Prefab):
    def __init__(self, key, rows, animator):
        super().__init__(rows)
        self.key = key
        self.skin = Animator(animator)
        character, = (r for r in rows if r["component"] == "Character")
        self.modes = [self.resolve(p) for p in character["value"]["_modes"]["Array"]]
        self.names = [row["path"].rsplit("/", 1)[-1] for row in self.modes]
        if self.names[0] != "Default" or len(self.names) != len(set(self.names)):
            raise ValueError(f"Invalid mode names: {key} {self.names}")
        self.hooks = []
        for mode in self.modes:
            hook = self.resolve(mode["value"]["_animatorHooker"])
            self.hooks.append(hook and hook["value"])
        self.overrides = {}
        self.extra_actions = {}

    def mode_keys(self, index, direction):
        return self.skin.keys(self.hooks[index], self.overrides.get((index, direction)))

    def attack(self, mode, ability, direction, clip):
        group = BRANCHES.get(self.key)
        if not group or mode not in group[0]:
            return self.strike(ability, direction, clip)
        if not ability:
            raise ValueError(f"Missing attack group: {self.key} {mode}")
        _, selector, names = group
        children = self.children(ability)
        labels = [child["path"].rsplit("/", 1)[-1] for child in children]
        if set(labels) != set(names):
            raise ValueError(f"Unmapped attack branches: {ability['path']} {labels}")
        if self.key == "char_427_vigil" and (not ability["value"]["_selectAbilitySequentially"] or labels != list(names)):
            raise ValueError(f"Unexpected ability sequence: {ability['path']}")
        branches = {}
        for child, label in zip(children, labels):
            branch = names[label]
            binding = self.strike(child, direction, clip)
            if branch in branches and binding != branches[branch]:
                raise ValueError(f"Conflicting attack branches: {child['path']}")
            branches[branch] = binding
        if self.key == "char_4211_snhunt":
            branches["RELOAD_NEXT"] = fields(body=branches["RELOAD"]["body"])
        return {selector: branches}

    def bind(self, index, extra):
        name = self.names[index]
        hook = self.hooks[index]
        ability = self.resolve(self.modes[index]["value"]["_attack"])

        def resolve(direction):
            keys = self.mode_keys(index, direction)
            clip = keys.get
            pose = fields(idle=clip("Idle"), stun=clip("Stun", clip("Die")), die=clip("Die"))
            begin = None
            born = clip("Born")
            transition = born if born != "Born" else None
            if name == "Empty" and extra:
                action, key = extra
                attack = {"byAction": {action: fields(body=clip(key))}}
            else:
                attack = self.attack(name, ability, direction, clip)
            if self.key == "char_4098_vvana" and name == "S3_2":
                begin = clip("Skill_3_Begin_B")
            if self.key == "char_4179_monstr" and name == "S3_Restore":
                transition = clip("Skill_3_Back")
            disabled = self.skin.disabled(hook, keys)
            return pose, fields(begin=begin, transition=transition, attack=attack,
                                actions=self.extra_actions.get((index, direction)),
                                transitions=disabled or None)

        return directional(resolve)


def compile_bindings(operators, characters, skins, skills, templates, skill_table):
    bindings = {}
    for key, equipped in operators.items():
        animator, = skins[key]
        operator = Operator(key, characters[key], animator["value"])
        poses, actions = {}, {}
        for skill, source in equipped.items():
            values = {next((x["value"] for x in level["blackboard"]
                            if x["key"].lower() == "mode"), None)
                      for level in skill_table[skill]["levels"]}
            if len(values) != 1:
                raise ValueError(f"Level-dependent mode: {skill}")
            poses[skill], action = Prefab(skills[source]).skill(operator, templates, values.pop())
            if action:
                actions[skill] = action
        selected = {"Default"} | RUNTIME_MODES.get(key, set())
        selected.update(row[k] for row in walk(poses) for k in ("base", "active") if k in row)
        if missing := selected.difference(operator.names):
            raise ValueError(f"Missing modes: {key} {missing}")

        def extra_key(path):
            source = equipped[path.partition("/")[0]]
            row, = (r for r in skills[source] if r["path"] == path and "_animKey" in r["value"])
            return row["value"]["_animKey"]

        extra = None
        if key in EXTRA_ACTIONS:
            path, action = EXTRA_ACTIONS[key]
            extra = action, extra_key(path)
        modes, animations = {}, {}
        for index, name in enumerate(operator.names):
            if name in selected:
                modes[name], animations[name] = operator.bind(index, extra)

        skin = operator.skin
        events = {name: extra_key(path) for name, path in EVENTS.get(key, {}).items()}
        if key == "char_4145_ulpia":
            # ulpia_s3_switch_mode[born] replaces Born at runtime within a single mode.
            events.update(S3_Respawn_A="Skill_3_ReStart_A", S3_Respawn_B="Skill_3_ReStart_B")
        if missing := set(events.values()) - skin.clips.keys():
            raise ValueError(f"Missing event clips: {key} {missing}")
        bindings[key] = dict(
            clips=skin.clips,
            poses=fields(modes=modes, skills=poses or None),
            animations=fields(modes=animations, skills=actions or None, events=events or None,
                              deploy=operator.mode_keys(0, "RIGHT").get("Born")),
            transitions=skin.transitions,
        )
    return bindings


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path, help="Arknights_Data/StreamingAssets/AB/Windows")
    args = parser.parse_args()
    skill_table = json.loads((EXCEL / "skill_table.json").read_bytes())
    operators = roster(skill_table)
    inputs = {k: list(v.values()) for k, v in operators.items()}
    rows = read_bindings(args.root, inputs)
    bindings = compile_bindings(operators, *rows, read_switches(args.root), skill_table)
    OUTPUT.write_text(json.dumps(bindings, indent=2, ensure_ascii=False) + "\n")
    subprocess.run(["node_modules/.bin/prettier", "--write", OUTPUT], check=True)
    print(f"{len(bindings)} operators, {sum(len(v['poses']['modes']) for v in bindings.values())} modes")


if __name__ == "__main__":
    main()
