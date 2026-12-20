"""Join registered enemy actions to the abilities referenced by each native UnitMode."""

import argparse
import json
import subprocess
from pathlib import Path

from bundles import read_enemies
from generate import Prefab, channel_clips, directional, fields

OUTPUT = Path("packages/web/src/spine/enemies.json")

# Content action IDs that differ from the EnemySkill on the prefab.
SKILLS = {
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
        animator = self.resolve(root["_animator"])["value"]
        self.animations = {a["animKey"]: a for a in animator["_animations"]["Array"]}
        self.common = [self.resolve(p) for p in root["_commonAbilities"]["Array"]]

    def abilities(self, mode):
        skills = {name(r).lower(): r for r in self.common if r}
        for skill in self.rows:
            if skill["component"] != "EnemySkill":
                continue
            if any(skill["path"].startswith(m["path"] + "/") and m != mode for m in self.modes):
                continue
            for ability in self.rows:
                if ability["owner"] == skill["owner"] and any(
                    k in ability["value"] for k in ("_animKey", "_abilities", "_abilityConfigs")
                ):
                    skills[name(skill).lower()] = ability
        return skills

    def animation(self, row, direction, clip):
        if not row:
            return {}
        if row["component"] == "AbilitySelectableGroup":
            # Only the Normal volley is available without the fountain effect.
            selected = {"enemy_10162_mnctpt": "Normal"}[row["path"].partition("/")[0]]
            choice, = (child for config in row["value"]["_abilityConfigs"]["Array"]
                       if name(child := self.resolve(config["_ability"])) == selected)
            return self.animation(choice, direction, clip)
        channel = self.attached(row, "ThreePartChannelingAnimation")
        if channel:
            return fields(**channel_clips(channel, direction, clip), channel=True)
        if row["component"] == "AbilitySequenceGroup":
            parts = [self.animation(self.resolve(p), direction, clip)
                     for p in row["value"]["_abilities"]["Array"]]
            animated = [part for part in parts if part]
            if len(animated) > 1:
                raise ValueError(f"Multiple animated abilities in {row['path']}")
            return animated[0] if animated else {}
        result = super().animation(row, direction, clip)
        if result and result.get("end") in (clip("Idle"), clip("Move")):
            result.pop("end", None)
        return result

    def bind(self, mode, entry):
        data = mode["value"]
        hook = self.resolve(data["_animatorHooker"])
        pairs = hook["value"]["_replaceAnimPairs"]["Array"] if hook else []
        replacements = {p["fromAnimKey"]: p["toAnimKey"] for p in pairs}
        skills = self.abilities(mode)
        transition = TRANSITIONS.get(entry["prefab"], {}).get(name(mode))
        if transition:
            for pointer in data["_generalAbilities"]["Array"]:
                ability = self.resolve(pointer)
                if ability:
                    skills[name(ability).lower()] = ability
        attack = self.resolve(data["_attack"])
        combat = self.resolve(data["_combat"])

        def clip(key):
            return self.animations.get(replacements.get(key, key), {}).get("animName")

        def resolve(direction):
            actions, variants = {}, {}

            def bind(table, key, ability):
                binding = self.animation(ability, direction, clip)
                if binding:
                    table[key] = binding

            for action in entry["actions"]:
                key = action["id"]
                if action["normal"]:
                    ability = (combat or attack) if action["combat"] else (attack or combat)
                    pre = self.attached(ability, "NoPreOneshotAnimation") if ability else None
                    if ability and ability["component"] == "AbilityRandomGroup" and entry["prefab"] == "enemy_2008_flking":
                        for pointer in ability["value"]["_abilities"]["Array"]:
                            child = self.resolve(pointer)
                            bind(variants, name(child), child)
                    elif pre:
                        variants["OPENING"] = fields(body=clip(pre["_animWithPre"]), end=clip(pre["_endAnim"]))
                        variants["FOLLOW_UP"] = fields(body=clip(pre["_animNoPre"]), end=clip(pre["_endAnim"]))
                    else:
                        bind(actions, key, ability)
                else:
                    bind(actions, key, skills.get(SKILLS.get(key, key).lower()))
                    for variant, skill in VARIANTS.get(key, {}).items():
                        bind(variants, variant, skills.get(skill.lower()))

            skill = entry.get("skill")
            if skill in REPLACEMENTS:
                source = skill
                if skill == "jesselton/charged-strike":
                    source = "ArmorPiercing" if name(mode) == "R" else "IronSandStorm"
                bind(variants, skill, skills.get(source.lower()))

            idle = self.animations.get(replacements.get("Idle", "Idle"), {})
            enter = self.animation(skills[transition.lower()], direction, clip) if transition else {}
            return fields(idle=clip("Idle"), idleOnce=True if idle.get("loop") == 0 else None,
                          move=clip("Move"), stun=clip("Stun"), die=clip("Die"),
                          transition=enter.get("body"),
                          actions=actions or None, variants=variants or None)

        return dict(name=name(mode), **directional(resolve))

    def compile(self, entry):
        speeds = {a["animName"]: a["speed"] for a in self.animations.values()
                  if a["animName"] and a["speed"] != 1}
        return fields(modes=[self.bind(m, entry) for m in self.modes], speeds=speeds or None)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path, help="Arknights_Data/StreamingAssets/AB/Windows")
    entries = roster()
    rows = read_enemies(parser.parse_args().root, {e["prefab"] for e in entries.values()})
    bindings = {key: Enemy(rows[e["prefab"]]).compile(e) for key, e in entries.items()}
    OUTPUT.write_text(json.dumps(bindings, indent=2, ensure_ascii=False) + "\n")
    subprocess.run(["node_modules/.bin/prettier", "--write", OUTPUT], check=True)
    print(f"{len(bindings)} enemies, {sum(len(v['modes']) for v in bindings.values())} modes")


if __name__ == "__main__":
    main()
