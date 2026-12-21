"""Join registered enemy actions to the abilities referenced by each native UnitMode."""

import argparse
import json
import subprocess
from pathlib import Path

from animator import Animator
from bundles import read_enemies
from generate import Prefab, channel_clips, directional, fields

OUTPUT = Path("assets/spine-bindings/enemies.json")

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


def roster():
    return json.loads(subprocess.check_output(["node", "--input-type=module", "-e", """
        import { createEnemyResolver, enemyFactories } from "arkbattle/content/enemies/catalog.js";
        import { selectEnemyData } from "arkbattle/data/enemy-database.js";
        import { loadEnemyDatabase } from "arkbattle/data/load.js";
        const database = await loadEnemyDatabase();
        const resolve = createEnemyResolver(database);
        const entries = {};
        for (const id of [...enemyFactories.keys()].sort()) {
            const { definition } = resolve({ id, level: 0, overwrittenData: null });
            const { fields } = selectEnemyData(database.get(id), 0);
            entries[id] = {
                prefab: fields.prefabKey,
                actions: (definition.action?.definitions ?? []).map(a => ({
                    id: a.id, normal: a.normalAttack,
                    combat: definition.action.engagementAttack === a.id,
                })),
                skill: definition.skill?.definition.id,
            };
        }
        console.log(JSON.stringify(entries));
    """]))


def name(row):
    return row["path"].rsplit("/", 1)[-1]


class Enemy(Prefab):
    def __init__(self, rows):
        super().__init__(rows)
        root, = (r["value"] for r in rows if "_modes" in r["value"])
        self.modes = [self.resolve(p) for p in root["_modes"]["Array"]]
        animator = self.resolve(root["_animator"])
        self.skin = None if animator["component"] == "EmptyAnimator" else Animator(animator["value"])
        self.common = [self.resolve(p) for p in root["_commonAbilities"]["Array"]]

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

    def animation(self, row, direction, clip):
        if not row:
            return {}
        if row["component"] == "AbilitySelectableGroup" and row["path"].partition("/")[0] == "enemy_10162_mnctpt":
            # Only the Normal volley is available without the fountain effect.
            choice, = (child for child in self.children(row) if name(child) == "Normal")
            return self.animation(choice, direction, clip)
        channel = self.attached(row, "ThreePartChannelingAnimation")
        if channel:
            return {"channel": channel_clips(channel, direction, clip)}
        if row["component"] == "AbilitySequenceGroup":
            parts = [self.animation(child, direction, clip) for child in self.children(row)]
            animated = [part for part in parts if part]
            if len(animated) > 1:
                raise ValueError(f"Multiple animated abilities in {row['path']}")
            return animated[0] if animated else {}
        result = super().animation(row, direction, clip)
        if result is None:
            raise ValueError(f"Unmapped enemy ability group: {row['path']}")
        if result and result.get("end") in (clip("Idle"), clip("Move")):
            result.pop("end", None)
        return result

    def bind(self, mode, entry):
        data = mode["value"]
        hook = self.resolve(data["_animatorHooker"])
        hook = hook and hook["value"]
        keys = self.skin.keys(hook)
        clip = keys.get
        disabled = self.skin.disabled(hook, keys)
        skills = self.abilities(mode)
        if entry["prefab"] == "enemy_9029_acfnc" and name(mode) == "Default":
            # Ordinary armor is cast by the half-HP talent, outside the skill list.
            summon, = (r for r in self.rows if r["path"].endswith("/Talents/Armor/SummonArmor")
                       and r["component"] == "EmptyAnimatedAbility")
            skills["sksummonarmor"] = summon
        transition = TRANSITIONS.get(entry["prefab"], {}).get(name(mode))
        if transition:
            for pointer in data["_generalAbilities"]["Array"]:
                ability = self.resolve(pointer)
                if ability:
                    skills[name(ability).lower()] = ability
        attack = self.resolve(data["_attack"])
        combat = self.resolve(data["_combat"])

        def resolve(direction):
            actions, variants = {}, {}

            def bind(table, key, ability):
                if ability:
                    binding = self.animation(ability, direction, clip)
                    if key in table and table[key] != binding:
                        raise ValueError(f"Conflicting branch: {mode['path']} {key}")
                    table[key] = binding

            for action in entry["actions"]:
                key = action["id"]
                if action["normal"]:
                    ability = (combat or attack) if action["combat"] else (attack or combat)
                    pre = self.attached(ability, "NoPreOneshotAnimation") if ability else None
                    if ability and ability["component"] == "AbilityRandomGroup" and entry["prefab"] == "enemy_2008_flking":
                        children = self.children(ability)
                        if {name(child) for child in children} != {"Combat1", "Combat2"}:
                            raise ValueError(f"Unmapped combat branches: {ability['path']}")
                        for child in children:
                            bind(variants, name(child), child)
                    elif pre:
                        variants["OPENING"] = fields(body=clip(pre["_animWithPre"]), end=clip(pre["_endAnim"]))
                        variants["FOLLOW_UP"] = fields(body=clip(pre["_animNoPre"]), end=clip(pre["_endAnim"]))
                    else:
                        bind(actions, key, ability)
                elif entry["prefab"] in ARMOR_HANDS and key == "BornAnim":
                    bind(actions, key, skills.get("2"))
                elif entry["prefab"] in ARMOR_HANDS and key == "Launch":
                    if "1" in skills:
                        opening = self.animation(skills["1"], direction, clip)
                        landing = self.animation(skills["launch_end"], direction, clip)
                        actions[key] = {"begin": opening["body"], "body": landing["body"]}
                elif key in VARIANTS:
                    for variant, skill in VARIANTS[key].items():
                        bind(variants, variant, skills.get(skill.lower()))
                else:
                    bind(actions, key, skills.get(SKILLS.get(key, key).lower()))

            skill = entry.get("skill")
            if skill in REPLACEMENTS or (skill == "1" and entry["prefab"] in ARMED_SPRINGS):
                source = skill
                if skill == "jesselton/charged-strike":
                    source = "ArmorPiercing" if name(mode) == "R" else "IronSandStorm"
                bind(variants, skill, skills[source.lower()])

            enter = self.animation(skills[transition.lower()], direction, clip) if transition else {}
            pose = fields(idle=clip("Idle"), move=clip("Move"), stun=clip("Stun"), die=clip("Die"))
            if entry["prefab"] == "enemy_9027_acfnca" and name(mode) == "MoveMode":
                # The skeleton has no Move track. Its flight cycle is bound to the mode idle.
                pose["move"] = pose["idle"]
            return pose, fields(transition=enter.get("body"), actions=actions or None,
                                variants=variants or None, transitions=disabled or None)

        return directional(resolve)

    def compile(self, entry):
        if self.skin is None:
            return None
        poses, animations = {}, {}
        for mode in self.modes:
            key = name(mode)
            if key in poses:
                raise ValueError(f"Duplicate enemy mode: {mode['path']}")
            poses[key], animations[key] = self.bind(mode, entry)
        for action in entry["actions"]:
            key = action["id"]
            if key in VARIANTS:
                for branch in VARIANTS[key]:
                    if not any(branch in m.get("variants", {}) for m in animations.values()):
                        raise ValueError(f"Missing variant: {entry['prefab']} {key} {branch}")
            elif not action["normal"] and not any(key in m.get("actions", {}) for m in animations.values()):
                raise ValueError(f"Missing action: {entry['prefab']} {key}")
        default = name(self.modes[0])
        return dict(
            clips=self.skin.clips,
            poses=fields(default=default if default != "Default" else None, modes=poses),
            animations=dict(modes=animations),
            transitions=self.skin.transitions,
        )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path, help="Arknights_Data/StreamingAssets/AB/Windows")
    entries = roster()
    rows = read_enemies(parser.parse_args().root, {e["prefab"] for e in entries.values()})
    bindings = {}
    for key, entry in entries.items():
        binding = Enemy(rows[entry["prefab"]]).compile(entry)
        if binding is not None:
            bindings[key] = binding
    OUTPUT.write_text(json.dumps(bindings, indent=2, ensure_ascii=False) + "\n")
    subprocess.run(["node_modules/.bin/prettier", "--write", OUTPUT], check=True)
    print(f"{len(bindings)} enemies, {sum(len(v['poses']['modes']) for v in bindings.values())} modes")


if __name__ == "__main__":
    main()
