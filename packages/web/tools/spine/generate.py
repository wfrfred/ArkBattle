"""Compile the registered operators' default skin and ability bindings offline."""

import argparse
import json
import subprocess
from pathlib import Path

from bundles import read_bindings, read_switches

EXCEL = Path("assets/arknights-game-data/zh_CN/gamedata/excel")
OUTPUT = Path("packages/web/src/spine/bindings.json")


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


def switches(actions, direction):
    for node in actions:
        condition = node.get("_conditionNode", {})
        if node["$type"].endswith("+SwitchMode"):
            if not node["_restoreDefault"]:
                yield node
        elif condition.get("$type", "").endswith("+CheckCharacterDefaultDirection") and not condition["_useBB"]:
            branch = "_succeedNodes" if condition["_direction"] == direction else "_failNodes"
            yield from switches(node.get(branch, []), direction)
        elif any(n.get("$type", "").endswith("+SwitchMode") for n in walk(node)):
            # Conditional modes depend on battle state which is absent from the asset manifest.
            yield None


def mode_index(rows, templates, direction, defaults):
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
        if row["component"] == "PassiveBuffAbility" and row["id"] not in wrapped:
            continue
        for buff in walk(data):
            actions = templates.get(buff.get("templateKey"))
            if not actions:
                continue
            for node in switches(actions, direction):
                if node is None:
                    indices.add(None)
                elif node["_loadModeFromBlackboard"]:
                    mode, = {entry["value"] for entry in buff["blackboard"]["Array"]
                             if entry["key"].lower() == "mode"} or {defaults}
                    indices.add(mode)
                else:
                    indices.add(node["_modeIndex"])
    if len(indices) == 1 and None not in indices:
        return int(indices.pop())
    return None


def directional(resolve):
    normal = resolve("RIGHT")
    result = dict(normal)
    for direction in ("DOWN", "UP"):
        other = resolve(direction)
        if other != normal:
            result[direction.lower()] = other
    return result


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

    def animation(self, row, direction, clip):
        if not row:
            return {}
        data = row["value"]
        if "_abilities" in data or "_abilityConfigs" in data:
            pointers = (data["_abilities"]["Array"] if "_abilities" in data else
                        [config["_ability"] for config in data["_abilityConfigs"]["Array"]])
            choices = [self.animation(self.resolve(p), direction, clip) for p in pointers]
            if row["component"] == "AbilityParallelGroup":
                choices = [choice for choice in choices if choice != {}]
            if choices and all(x == choices[0] for x in choices):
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

    def mode(self, pointer, mapper, loops):
        mode = self.resolve(pointer)["value"]
        hook = self.resolve(mode["_animatorHooker"])
        pairs = hook["value"]["_replaceAnimPairs"]["Array"] if hook else []
        replacements = {p["fromAnimKey"]: p["toAnimKey"] for p in pairs}

        def clip(key):
            return mapper.get(replacements.get(key, key))

        def resolve(direction):
            ability = self.resolve(mode["_attack"])
            channel = self.attached(ability, "ThreePartChannelingAnimation") if ability else None
            attack = (dict(channel_clips(channel, direction, clip), channel=True) if channel
                      else self.animation(ability, direction, clip))
            if attack and attack.get("end") == clip("Idle"):
                attack.pop("end")
            idle_key = replacements.get("Idle", "Idle")
            return fields(idle=clip("Idle"), idleOnce=True if loops.get(idle_key) == 0 else None,
                          attack=attack, stun=clip("Stun"), die=clip("Die"))

        return directional(resolve)

    def cast(self, row, direction, clip):
        if row["component"] == "AbilitySequenceGroup":
            return [name for p in row["value"]["_abilities"]["Array"]
                    if (child := self.resolve(p))
                    for name in self.cast(child, direction, clip)]
        attack = self.animation(row, direction, clip)
        return [attack] if attack and "body" in attack else []

    def skill(self, mapper, templates, defaults, mode_count):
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
            mode = mode_index(self.rows, templates, direction, defaults)
            if base >= mode_count or (mode is not None and not 0 <= mode < mode_count):
                raise ValueError((root["path"], mode))
            opening = data["_beginAnimDown"] if direction == "DOWN" else ""
            binding = fields(
                base=base if base > 0 else None,
                mode=mode,
                begin=mapper.get(opening or data["_beginAnim"]) if data["_playSkillBeginAnim"] else None,
            )
            if attack_driven and len(abilities) == 1:
                attack = self.animation(abilities[0], direction, mapper.get)
                if attack:
                    binding["attack"] = attack
            elif not attack_driven:
                sequence = [name for ability in abilities for name in self.cast(ability, direction, mapper.get)]
                if sequence:
                    binding["cast"] = sequence
            if channel:
                binding["channel"] = channel_clips(channel, direction, mapper.get)
            elif len(children) == 1 and "cast" not in binding:
                # A later channel in a mixed sequence cannot start at activation.
                binding["channel"] = channel_clips(children[0], direction, mapper.get)
            return binding

        return directional(resolve)


def compile_bindings(operators, characters, skins, skills, templates, skill_table):
    bindings = {}
    for key, equipped in operators.items():
        prefab = Prefab(characters[key])
        character, = (r for r in prefab.rows if r["component"] == "Character")
        animator, = skins[key]
        animations = animator["value"]["_animations"]["Array"]
        mapper = {e["animKey"]: e["animName"] for e in animations if e["animName"]}
        speeds = {e["animName"]: e["speed"] for e in animations if e["speed"] != 1}
        loops = {e["animKey"]: e["loop"] for e in animations}
        modes = [prefab.mode(p, mapper, loops) for p in character["value"]["_modes"]["Array"]]
        actions = {}
        for skill, source in equipped.items():
            values = {x["value"] for level in skill_table[skill]["levels"]
                      for x in level["blackboard"] if x["key"].lower() == "mode"}
            default = values.pop() if len(values) == 1 else None
            actions[skill] = Prefab(skills[source]).skill(mapper, templates, default, len(modes))
        bindings[key] = fields(modes=modes, skills=actions, speeds=speeds or None)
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
    print(f"{len(bindings)} operators, {sum(len(v['modes']) for v in bindings.values())} modes")


if __name__ == "__main__":
    main()
