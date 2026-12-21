"""Compile native playback keys, switching rules and ability animations."""

from abilities import Prefab, fields


def add_rule(table, source, target, via):
    targets = table.setdefault(source, {})
    if target in targets and targets[target] != via:
        raise ValueError(f"Conflicting transitions {source} -> {target}: {targets[target]} / {via}")
    targets[target] = via


class Animator:
    def __init__(self, data):
        self.clips = {}
        self.by_name = {}
        for entry in data["_animations"]["Array"]:
            key, name = entry["animKey"], entry["animName"]
            if not key or not name:
                continue
            clip = dict(name=name, loop=bool(entry["loop"]), speed=entry["speed"])
            if key in self.clips and self.clips[key] != clip:
                raise ValueError(f"Conflicting clips for {key}")
            self.clips[key] = clip
            self.by_name.setdefault(name, []).append(key)

        self.transitions = {}
        for rule in data["_mixSettings"]["Array"]:
            sources = self.by_name.get(rule["sourceAnimName"])
            targets = self.by_name.get(rule["targetAnimName"])
            if not sources or not targets or not rule["mixAnimName"]:
                continue
            via = self.mix_key(rule["mixAnimName"])
            for source in sources:
                for target in targets:
                    add_rule(self.transitions, source, target, via)

    def mix_key(self, name):
        clip = dict(name=name, loop=False, speed=1)
        for key, candidate in self.clips.items():
            if candidate == clip:
                return key
        key = name
        suffix = 0
        while key in self.clips:
            suffix += 1
            key = f"{name}_{suffix}"
        self.clips[key] = clip
        return key

    def keys(self, hook, overrides=None):
        keys = {key: key for key in self.clips}
        if hook:
            for pair in hook["_replaceAnimPairs"]["Array"]:
                keys[pair["fromAnimKey"]] = pair["toAnimKey"]
        if overrides:
            keys.update(overrides)
        keys = {key: target for key, target in keys.items() if target in self.clips}
        if hook:
            for excluded in hook["_excludeAnimKeys"]["Array"]:
                keys[excluded] = None
        return keys

    def disabled(self, hook, keys):
        table = {}
        if hook:
            for rule in hook["_disableSwitchSettings"]["Array"]:
                target = keys.get(rule["targetAnimName"])
                if target:
                    for source in self.by_name.get(rule["sourceAnimName"], []):
                        add_rule(table, source, target, None)
        return table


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


class AnimatedPrefab(Prefab):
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
