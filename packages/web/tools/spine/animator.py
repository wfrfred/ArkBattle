"""Compile one skin's native playback keys and switching rules."""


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
