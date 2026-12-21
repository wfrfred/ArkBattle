"""Join registered enemy actions to the abilities referenced by each native UnitMode."""

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import roster
from abilities import ARMOR_HANDS, VARIANTS, EnemyPrefab, fields, name
from bundles import read_enemies
from output import write_tables
from spine.animator import AnimatedPrefab, Animator, channel_clips, directional

OUTPUT = Path("assets/spine-bindings/enemies.json")


class Enemy(EnemyPrefab, AnimatedPrefab):
    def __init__(self, rows):
        super().__init__(rows)
        animator = self.resolve(self.root["_animator"])
        self.skin = None if animator["component"] == "EmptyAnimator" else Animator(animator["value"])

    def animation(self, row, direction, clip):
        if not row:
            return {}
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
        abilities, choices, transition = self.actions(mode, entry)
        normal = {action["id"] for action in entry["actions"] if action["normal"]}
        landing = None
        if entry["prefab"] in ARMOR_HANDS and "Launch" in abilities:
            landing = self.abilities(mode)["launch_end"]

        def resolve(direction):
            actions = {}
            variants = {key: self.animation(row, direction, clip) for key, row in choices.items()}
            for key, ability in abilities.items():
                pre = self.attached(ability, "NoPreOneshotAnimation") if key in normal else None
                if pre:
                    variants["OPENING"] = fields(body=clip(pre["_animWithPre"]), end=clip(pre["_endAnim"]))
                    variants["FOLLOW_UP"] = fields(body=clip(pre["_animNoPre"]), end=clip(pre["_endAnim"]))
                elif key == "Launch" and landing:
                    opening = self.animation(ability, direction, clip)
                    end = self.animation(landing, direction, clip)
                    actions[key] = {"begin": opening["body"], "body": end["body"]}
                else:
                    actions[key] = self.animation(ability, direction, clip)

            enter = self.animation(transition, direction, clip)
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
    entries = roster.enemies()
    rows = read_enemies(parser.parse_args().root, {e["prefab"] for e in entries.values()})
    bindings = {}
    for key, entry in entries.items():
        binding = Enemy(rows[entry["prefab"]]).compile(entry)
        if binding is not None:
            bindings[key] = binding
    write_tables({OUTPUT: bindings})
    print(f"{len(bindings)} enemies, {sum(len(v['poses']['modes']) for v in bindings.values())} modes")


if __name__ == "__main__":
    main()
