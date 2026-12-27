# 卫戍协议的牌库与回合属性资料

2026-12-27。对应[案例 118](../../cases/118-stronghold-pool-and-shop.md)和[案例 119](../../cases/119-stronghold-enemy-round-scaling.md)。[observations.json](observations.json) 记录输入指纹、金币样本和三组回合读数。原图由提问者提供，按画面文字人工转录，未收录弹幕为实测数据。图像只登记来源和 SHA-256，未分发原图。取证日期指本次整理日期。

| 截图标签 | 来源和记录范围 |
| --- | --- |
| previous-season | 提问者标注为上季的卡池机制摘要，未给出测试过程 |
| multiplayer-comment | 星月协鸣的联机卡池评论，画面日期 2026-11-23，含单卡测试范围 |
| coin | 穿山渡海，装备刷新实测“同名库存”第 06 页，B、D 两组全部刷新为分母 |
| operator、equipment-I-III、equipment-IV、equipment-V、equipment-VI | 黑蓑影卫攻略组的干员公式、缪尔赛思与各阶装备图。按本地表名及 Stronghold 0.4.2 的 `items.json` 和装备图标辨认，单品清单见案例 118 |
| enemy-rounds | 黑蓑影卫攻略组“数值变化”。三组数据按回合 1–15 排列，移速从加成百分数换算为倍率，画面未给出具体版本号 |

[SquadPool 的页面脚本](https://squad-pool.com/arknights-pool.js?v=20261126-1)标明来源为[黑蓑影卫攻略组、重辅猫咖的刷新调查](https://www.bilibili.com/video/BV1QV1czHE9o/)。记录页内的 `CAP`、`EQUIP`、`pl-equip`、`pl-streak` 和 `pl-calc`，与截图交叉对照。页面摘要省略了部分单品，未获取原始试验日志。

## 复核

在仓库根目录运行。装备对照需要本地游戏原表。两组历史倍率比较使用 [Stronghold 0.4.2](https://github.com/sganggs/Stronghold-Protocol/releases/tag/v0.4.2) 素材包的 `data/versions`，缺少时只跳过对应配置对比。下列检查能复核原表关系与数值拟合，不能复现线上抽选或确定补丁号。

```sh
python3 - <<'PY'
import json
from itertools import accumulate
from operator import mul
from pathlib import Path

data = Path("assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json")
season = json.loads(data.read_text())["activity"]["AUTOCHESS"]["act3autochess"]["V3_1_1"]
items = season["trapChessDataDict"]
base = season["chessNormalIdLookupDict"]
shop = season["trapShopChessDatas"]
upgrades = {k: v["upgradeChessId"] for k, v in items.items() if v["upgradeChessId"]}
assert len(items) == 116 and len(upgrades) == 46
assert all(items[k]["upgradeNum"] == 2 and base[v] == k for k, v in upgrades.items())
assert len(shop) == 70 and all(not row["hideInShop"] for row in shop.values())
materials = {k: v for k, v in items.items() if v["fuseResult"]}
assert len(materials) == 10 and len({v["fuseResult"] for v in materials.values()}) == 5
for k, row in materials.items():
    other, product = row["fuseWith"], row["fuseResult"]
    assert materials[other]["fuseWith"] == k and materials[other]["fuseResult"] == product
    assert items[product]["isGolden"] and base[product] == product and product in shop
    if k < other:
        print(*(season["effectInfoDataDict"][items[x]["effectId"]]["effectName"]
                for x in (k, other, product)))

batch = Path("docs/research/evidence/stronghold-pool-and-scaling-20261227")
rounds = json.loads((batch / "observations.json").read_text())["result"]["enemyRounds"]
for version, label in [("v3_1", "初版"), ("v3_1_1", "平衡性1")]:
    path = Path(f"assets/media/data/versions/act3autochess-{version}/config.json")
    if not path.exists():
        print("跳过", path)
        continue
    scale = json.loads(path.read_text())["modes"]["mode_multi_abyss"]["enemyScale"]
    for field, values in rounds[label].items():
        for r, observed in enumerate(values, 1):
            value = scale[str(r)][field]
            if round(value, 2) != observed:
                print(version, r, field, value, observed)
hp = [1.2, 1.2, 1.05, 1.2, 1.25, 1.2, 1.2, 1.15, 1.2, 1.3, 1.2, 1.25, 1.1, 1.15, 1.2]
atk = [1.1, 1.1, 1, 1.1, 1, 1.1, 1.05, 1.05, 1, 1.05, 1.1, 1, 1.05, 1.1, 1]
for field, steps in [("hp", hp), ("atk", atk)]:
    assert [round(v, 2) for v in accumulate(steps, mul)] == rounds["平衡性2"][field]
PY
python3 -B .agents/skills/arkbattle-native-research/scripts/archive.py --batch docs/research/evidence/stronghold-pool-and-scaling-20261227
```

本次输出五对材料与成品，三个不一致的读数均为 `v3_1_1` 第 5–7 回合生命。两列累计乘积均与“平衡性 2”的显示值相符。
