"""Extract the default actor, ability, projectile and animation records for Eyjafjalla."""
import argparse
import hashlib
import json
import runpy
import subprocess
import sys
import tempfile
from pathlib import Path

sys.dont_write_bytecode = True
tools = Path(".agents/skills/arkbattle-native-research/scripts")
sys.path.insert(0, str(tools))
from native import DEFAULT_GAME, fingerprint
from unity_assets import Reader, bundle, script, serialized

helper = runpy.run_path("docs/research/evidence/targeting-pipeline-20261109/content/extract_content.py")
decode = helper["decode"]
read_trees = helper["helper"].trees
spine_reader = Path("docs/research/evidence/attack-timing-inputs-20261117/read-spine.cjs")
spine_hash = "f1e0a31b9906e4d4daf2733857d21381ddbbe75adec7f4d83e1cc9b2b070dfc1"

fields = {
    "UnitMode": "_attack _attackTrigger _animatorHooker",
    "SimpleUnitAnimatorHooker": "_excludeAnimKeys _replaceAnimPairs _disableSwitchSettings",
    "SelectorTrigger": "_keepTarget _minTargetNum _overrideSearchTargetTick",
    "AdvancedSelector": "_targetSide _targetMotion _targetCategory _postFilter _maxNum _sortByTauntAtLast",
    "RandomSelector": "_targetSide _targetMotion _targetCategory _selectNum _excludeSelf _alwaysAppendSelf",
    "RangedAttack": "_selector _selectTargetSource _selectTargetTiming _alwaysIncludeTarget _interuptIfTargetDead _animKey _timeMode _preDelay _maxAnimScale _faceToTarget _waitForAttackEvent _attackType _damageType _resetCdStrategy _projectileKey _mountPointType _useMountGroup _projectileDestination _useCachedAtkOnly _useDynamicAttackType",
    "AttachOrDetachSkill": "_defaultModeIndex _rangeIdModeIndex _attackBlackboardModeIndex _switchToState _limitGlobalTriggerTime",
    "PassiveOneOfBuffAbility": "_selectMethod _buffs",
    "CastSkill": "_attackBlackboardModeIndex _rangeIdModeIndex _allowNoTarget _checkHasTargetBeforeDoCast _resetAbilityCooldownWhenCastEnd",
    "ActiveBuffAbility": "_buffs _waitForAttackEvent _waitForCasting _interuptIfTargetDead _resetCdStrategy _preDelay _escapeTime",
    "ThreePartChannelingAnimation": "_default _fireAttackFinishEvent _fireAnimEndEvent _waitForAttachFinishEvent",
    "CharacterAnimator": "_animations",
    "BoneFollower": "skeletonRenderer boneName followXYPosition followZPosition",
    "SimpleProjectile": "_lifeTime _hitNumType _maxHitNum _stopWhenSourceInvalid _alwaysHitTraceTargetInTheEnd _alwaysHitTraceTargetWhenReached _mainEffect _movementAdjustableStatus _eliminatableStatus",
    "AdvancedMovement": "_moveType _speed _delayToStart _delayAfterReached _speedKey _fixProjectileHasReached",
    "ParacurveMovement": "_speed _raiseHeight _noRaiseHeightThreshold _delayAfterReached _delayTime _comeBack",
}

def files(path):
    return ((name, data) for name, data in bundle(path)[0] if not name.endswith((".resS", ".resource")))

def scan(path, relative, roots, scripts, runtime):
    components, animations, skin_scripts = [], [], []
    for name, data in files(path):
        trees, externals = read_trees(data)
        objects = {o["id"]: o for o in serialized(data)["objects"]}
        def raw(o):
            return data[o["start"]:o["start"] + o["size"]]
        def value(o):
            return decode(raw(o), trees[o["typeid"]])
        names, transforms = {}, {}
        for oid, o in objects.items():
            if o["classid"] == 1:
                reader = Reader(raw(o))
                reader.read(reader.val("i") * 12)
                reader.val("i")
                names[oid] = reader.string()
            elif o["classid"] == 4:
                v = value(o)
                transforms[oid] = v["common:374"]["m_PathID"], v["m_Father"]["m_PathID"]
        owner_transforms = {owner: t for t, (owner, _) in transforms.items()}
        for oid, o in objects.items():
            if o["classid"] != 114:
                continue
            tid = owner_transforms.get(int.from_bytes(raw(o)[4:12], "little", signed=True))
            hierarchy = []
            while tid:
                owner, tid = transforms[tid]
                hierarchy.insert(0, names[owner])
            if not hierarchy or hierarchy[0] not in roots:
                continue
            v = value(o)
            ptr = v["common:490"]
            script_file = name if not ptr["m_FileID"] else externals[ptr["m_FileID"] - 1]["path"].split("/")[-1]
            cls = scripts.get((script_file, ptr["m_PathID"]))
            if hierarchy[0] == "DefaultSkin":
                skin_scripts.append(dict(path="/".join(hierarchy), pathId=str(oid), script=cls))
            if cls == "SkeletonAnimation" and hierarchy[0] == "DefaultSkin":
                skeleton_id = v["skeletonDataAsset"]["m_PathID"]
                text_id = value(objects[skeleton_id])["skeletonJSON"]["m_PathID"]
                rd = Reader(raw(objects[text_id]))
                skeleton_name = rd.string()
                payload = rd.read(rd.val("i"))
                with tempfile.NamedTemporaryFile() as skel:
                    skel.write(payload)
                    skel.flush()
                    summary = json.loads(subprocess.check_output(["node", spine_reader, runtime, skel.name]))
                animations.append(dict(path="/".join(hierarchy), skeletonId=str(skeleton_id), textId=str(text_id),
                    name=skeleton_name, sha256=hashlib.sha256(payload).hexdigest(), data=summary))
            if cls not in fields:
                continue
            selected = {key: v[key] for key in fields[cls].split()}
            if cls == "CharacterAnimator":
                for side in ["_front", "_back"]:
                    selected[side] = {
                        key: v[side][key] for key in ["skeleton", "muzzlaTransform", "hitTransform"]
                    }
            components.append(dict(path="/".join(hierarchy), file=name, pathId=str(oid), script=cls,
                scriptId=str(ptr["m_PathID"]), scriptFile=script_file, sha256=hashlib.sha256(raw(o)).hexdigest(),
                values=selected))
    return dict(bundle=relative, sha256=fingerprint(path)["sha256"], components=components, animations=animations, defaultSkinScripts=skin_scripts)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game", type=Path, default=DEFAULT_GAME)
    parser.add_argument("--spine-runtime", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    if fingerprint(args.spine_runtime)["sha256"] != spine_hash:
        raise ValueError("Unexpected Spine 3.8 reader fingerprint")
    base = args.game / "Arknights_Data/StreamingAssets/AB/Windows"
    script_bundles = ["anon/bac85f8fe65f27a2b7ea13fff6de62e8.bin", "anon/88b3c3ecaaefa6003de730686dd5ac53.bin"]
    scripts = {}
    for relative in script_bundles:
        if (base / relative).exists():
            for name, data in files(base / relative):
                for obj in serialized(data)["objects"]:
                    if obj["classid"] == 115:
                        scripts[(name, obj["id"])] = script(obj, data)["cl"]
    selected = {
        "charpack/char_180_amgoat.ab": ["char_180_amgoat"],
        "battle/prefabs/[uc]skills.ab": ["skchr_amgoat_1", "skchr_amgoat_3"],
        "chararts/char_180_amgoat.ab": ["DefaultSkin"],
        "battle/prefabs/[uc]projectiles.ab": ["projectile_amgoat" + skill + variant for skill in ["", "_s3"] for variant in ["", "_logic", "_graphic"]],
    }
    result = dict(spineRuntimeSha256=spine_hash, sources=[
        scan(base / relative, relative, roots, scripts, args.spine_runtime)
        for relative, roots in selected.items()
    ])
    args.out.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")

if __name__ == "__main__":
    main()
