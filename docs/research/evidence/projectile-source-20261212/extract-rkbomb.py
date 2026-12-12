"""Re-extract the shield, nested input and attribution evidence from the repo root."""
import argparse, json, runpy, sys
from pathlib import Path

sys.dont_write_bytecode = True
helper = Path("docs/research/evidence/enemy-e1-b-20261211/extract.py")
e = runpy.run_path(str(helper))
from native import Native, fingerprint
from unity_assets import bundle, serialized, script

parser = argparse.ArgumentParser()
parser.add_argument("--game", type=Path, default=e["GAME"])
parser.add_argument("--out", type=Path, required=True)
args = parser.parse_args()
args.out.mkdir(parents=True, exist_ok=True)
read, dump = e["jread"], e["dump"]
base = args.game / "Arknights_Data/StreamingAssets/AB/Windows"
hot = args.game / "Arknights_Data/PersistentData/Bundles"
mf = hot / "hot_update_list.json"
manifest = read(mf)

def actual(name):
    return hot/name if (hot/name).exists() else base/name

mono = actual("anon/76d3c22213155a6eeaed6d0e36b96036.bin")
scripts = {(n,o["id"]):script(o,d) for n,d in bundle(mono)[0] if not n.endswith((".resource",".resS")) for o in serialized(d)["objects"] if o["classid"]==115}
entries = [x for x in manifest["abInfos"] if x["name"].startswith(("battle/enm_pfb_27.", "charpack/char_4247_oxi.", "battle/prefabs/[uc]skills.", "config/buff_template_holder."))]
assert len(entries)==4
old = Path("docs/research/evidence/b3-primal-guard-20261211")
checks = []
target_keys = ["oxi_s_2_guard_manager", "rkbomb_m0_t[shield]", "oxi_shared_fire_field_damage"]
for x in entries:
    p = actual(x["name"])
    if x["name"].startswith("battle/enm_pfb_27."):
        prefab = e["extract_prefabs"](p,scripts,{"enemy_10126_rkbomb"})
        assert not prefab["failures"]
        prefab["components"] = [v for v in prefab["components"] if v["pathId"]=="-8155059271751019763"]
        assert len(prefab["components"]) == 1
    elif x["name"].startswith("config/"):
        holder = e["holder"](p,target_keys)
        holder["templates"] = [v for v in holder["templates"] if v["key"] in target_keys]
        assert len(holder["templates"])==3
        for v in holder["templates"]:
            if v["key"].startswith("oxi_"):
                assert v["events"]==next(o["events"] for o in read(old/"holder.json")["result"]["rows"] if o["key"]==v["key"])
    else:
        previous = next(s for s in read(old/"prefabs.json")["provenance"]["sources"] if Path(s["path"]).name==p.name)
        assert previous["sha256"] == fingerprint(p)["sha256"]
        checks.append(fingerprint(p))
root = Path("assets/arknights-game-data/zh_CN/gamedata/levels")
stage = root/"obt/main/level_main_16-10.json"
db = root/"enemydata/enemy_database.json"
level = read(stage)
key = "enemy_10126_rkbomb"
i,row = next((i,r) for i,r in enumerate(read(db)["enemies"]) if r["Key"]==key)
j,ref = next((i,r) for i,r in enumerate(level["enemyDbRefs"]) if r["id"]==key)
spawn = level["waves"][0]["fragments"][0]["actions"][0]
assert spawn["key"] == key and spawn["actionType"] == "SPAWN"
config = dict(provenance=dict(manifest=fingerprint(mf), versionId=manifest["versionId"], entries=entries, scripts=fingerprint(mono), helper=fingerprint(helper), decoder=fingerprint(e["HELPER"]), sources=[fingerprint(stage),fingerprint(db)], comparedWithCase72=checks), result=dict(stage={f"/enemyDbRefs/{j}":ref,"/waves/0/fragments/0/actions/0":spawn},database={f"/enemies/{i}/Key":key, f"/enemies/{i}/Value/0":row["Value"][0]},prefab=prefab,holder=holder))
dump(args.out/"rkbomb-config.json",config)
n = Native(args.game)
assert n.provenance()["client"]["dll"]["sha256"] == "814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81"
fields = {"Torappu.Battle.Context":["m_source","m_modifier","m_projectile"],"Torappu.Battle.Context/Snapshot":["source","modifier","projectile"], "Torappu.Battle.Abilities.PassiveBuffAbility":["_buffs"], "Torappu.Battle.Buff":["m_source","m_sourceProjectile"],"Torappu.Battle.Action.Nodes/InverseDamage":None}
picked = {}
for t in n.types:
    name=n.typename(t["index"])
    if name in fields:
        picked[name]=[{k:f[k] for k in ("name","offset","unboxedOffset","typeName")} for f in n.fields(t["index"]) if not f["static"] and (fields[name] is None or f["name"] in fields[name])]
assert len(picked)==len(fields)
# Always include named calls; additionally retain argument setup and gates.
select = {
    64494:"60ad47-60ad7b",95616:"ff46bc-ff46c8",64533:"60a2cc-60a2e2 60a30d-60a30d 60a3d0-60a3d9 60a3fe-60a45d",
    68080:"732cce-732cce 732d5c-732d5c",68079:"732b6e-732b6e 732bf9-732bf9",66824:"6db3a8-6db3a8 6db800-6db832",
    66613:"6c7cb0-6c7cdf 6c816a-6c818f",66564:"6d0923-6d0933",
    66755:"6cde75-6cded5",67204:"708f80-708fad",67206:"7094c0-7094cf 709543-70954c 7095ab-7095c0 70983a-709846 7098a3-7098b7",
    67203:"709308-709332",67221:"706ac0-706afb",67229:"706917-706941",
    100347:"11610fb-1161102 11611a2-11611a5 11611cf-1161207 1161257-1161282 11612bc-11612e9 1161308-1161316 116133b-116136f 116147a-11614b5 11614e0-1161543",
    80569:"b6cf47-b6cf50 b6cfb1-b6cfb6 b6cff5-b6d00f b6d03f-b6d071",73050:"",
    68202:"733ca1-733cab",68204:"7439f8-743a2d",68246:"73dd23-73dd44",66909:"6ec181-6ec18f",66673:"6c71d8-6c720a",66754:"",
    102823:"1219063-12190a9 12190d6-12190f7",68190:"73c48e-73c4c9 73c70b-73c727 73c75f-73c76a",
}
methods=[]
for i,ranges in select.items():
    m=n.method(i)
    a=m["address"]
    bounds=[tuple(0x180000000+int(j,16) for j in pair.split("-")) for pair in ranges.split()]
    limit=n.addresses[n.addresses.index(a)+1]
    limit={64494:0x18060adc6,95616:0x180ff46d9,64533:0x18060a494,68080:0x180732f20,68079:0x180732ca8,66824:0x1806db917,66613:0x1806c8eb2,66564:0x1806d0948,66755:0x1806ce22b,67204:0x180708fb3,67206:0x180709afa,67203:0x18070941a,100347:0x18116154f,80569:0x180b6d080,73050:0x18095229d,68202:0x180733e4c,68204:0x180743dad,68246:0x18073ddd9,66909:0x1806ec277,66673:0x1806c7320,66754:0x1806ce7d8,102823:0x181219132,68190:0x18073c7fc}.get(i,limit)
    instructions=[]
    blocks=[]
    while a<limit:
        part=n.disassemble_at(a,limit-a)
        assert part["fullyDecoded"],(i,part["address"],part["decodedEnd"],part["end"])
        for r in part["instructions"]:
            va=int(r["address"],16)
            callees=[s for s in r.get("methods",[]) if s.startswith(("Torappu.Battle.","Torappu.Blackboard.","UnityEngine.Object.")) and len(r["methods"])<15]
            if callees or any(lo<=va<=hi for lo,hi in bounds):
                instructions.append([r["address"],r["mnemonic"],r["operands"],callees])
        blocks.append([part["address"],part["end"],part["bytesSha256"]])
        a=int(part["end"],16)
    methods.append(dict(methodIndex=i,fullname=m["fullname"],address=hex(m["address"]),slot=m["slot"],parameters=[p["name"] for p in m["parameters"]],blocks=blocks,selectedInstructions=instructions))
dump(args.out/"rkbomb-native.json",dict(provenance={k:v for k,v in n.provenance().items() if k in ("client","scope")},result=dict(fields=picked,methods=methods)))
