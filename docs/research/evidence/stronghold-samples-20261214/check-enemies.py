import json
import re
from collections import Counter, defaultdict
from pathlib import Path

root = Path("assets/arknights-game-data/zh_CN/gamedata")


def load(path):
    return json.loads((root / path).read_text(encoding="utf-8"))


def ids(data):
    return set(re.findall(r"enemy_[0-9]{4,}_[a-zA-Z0-9_]+", json.dumps(data)))


activity = load("excel/activity_table.json")["activity"]["AUTOCHESS"]["act3autochess"]["V3_1_1"]
handbook = load("excel/enemy_handbook_table.json")["enemyData"]
database = {row["Key"]: row["Value"][0]["enemyData"] for row in load("levels/enemydata/enemy_database.json")["enemies"]}
levels = list((root / "levels/activities/act3autochess").glob("*.json"))
assert len(levels) == 64
files = Counter()
refs = set()
for path in levels:
    level = json.loads(path.read_text(encoding="utf-8"))
    files.update(ids(level))
    refs.update(row["id"] for row in level["enemyDbRefs"])

tags = defaultdict(set)
for key, count in files.items():
    tags[key].add(f"关卡({count})")
for pool, members in activity["enemyInfoDict"].items():
    for key in ids(members):
        tags[key].add("主题池:" + pool)
for effect, buffs in activity["effectBuffInfoDataDict"].items():
    for key in ids(buffs):
        tags[key].add("词条:" + activity["effectInfoDataDict"][effect]["effectType"])
for field, label in [("trainingData", "教学"), ("modeDataDict", "模式")]:
    for key in ids(activity[field]):
        tags[key].add(label)

seen = set()
listing = Path(__file__).with_name("act3autochess-enemies.md").read_text(encoding="utf-8")
for section in listing.split("## ")[1:]:
    rank = re.match("[A-Z]+", section)[0]
    members = set()
    for line in section.splitlines():
        if not line.startswith("| `"):
            continue
        _, key, name, marker, sources, _ = map(str.strip, line.split("|"))
        key = key.strip("`")
        assert key not in seen and key in tags, key
        seen.add(key)
        members.add(key)
        assert rank == handbook[key]["enemyLevel"], key
        assert marker == ("9xxx" if re.match("enemy_9[0-9]{3}_", key) else ""), key
        labels = set()
        for label in sources.split(", "):
            prefix, sep, value = label.partition(":")
            labels.update(prefix + sep + part for part in value.split("/"))
        assert labels == tags[key], (key, labels, tags[key])
        battle_rank = database[key]["levelType"]["m_value"]
        if rank != battle_rank:
            print(key, rank, battle_rank)
    print(rank, len(members), len({key.split("_")[1] for key in members}))
assert seen == tags.keys(), seen ^ tags.keys()
print("union", len(seen), "files", len(files), "enemyDbRefs", len(refs), "other", sorted(files.keys() - refs))
