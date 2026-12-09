# 普通 HP 伤害的四项来源穿透属性

2026-12-10。补核 [Case 38](../../cases/38-damage-classification-and-permissions.md) 的公式入口；复用 [Case 39](../../cases/39-death-attribution-and-attribute-ranges.md) 的通用属性求值、范围及 [Case 18](../../cases/18-projectile-source-and-target-lifecycles.md) 的来源身份与缓存政策。当前 Windows x64 客户端 DLL SHA256 `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`，metadata v29 SHA256 `b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`。没有执行游戏或验证活跃 XLua。

[原生选择](native.json) 保存当前入口、Getter、AttackInfo 字段与必要常量；五个 .asm 保留决定分支的后继区间（入口自身的 .pdata 局部范围不足以覆盖 fallback）。[原表摘录](module-traits.json) 为固定镜像实际模组 trait 配置，非当前客户端活跃 Prefab 的解码结果。

| 证据 | 直接确认 |
| --- | --- |
| `CalculateDamage #66419` 后继 `0x1806b9f1e`，call `0x1806b9f6e`、`0x1806b9faf`、`0x1806ba01a` | 按各自事件标志，来源事件先于目标事件，之后进入 NoEvent 公式。 |
| `CalculateDamageNoEvent #66420` 后继 `0x1806b9bb1` | source Unity-null 检查在 `0x1806b9c12..1c`；非空来源按最终 damageType 分别查询比例（`0x1806b9cb5/cf`）及固定（`0x1806b9d8e/a8`）属性；无来源保留两项为零。最后 `0x1806b9e2b` 调 Internal。它不要求触发来源公式事件。 |
| `CalculatePenetrateRatio #66429` / `CalculatePenetrateFixed #66430` | 独立 helper 按类型转发来源 Getter，普通 fallback 不使用 target 作额外修正；非物／法类型返回零。 |
| Entity Getter #68005..68008 | 各自读取 Attributes.GetValue；ID17(0x11)、25(0x19)、18(0x12)、27(0x1b)。不是读取攻击轮或弹道对象的字段。 |
| `CalculateDamageInternal #66421` 后继 `0x1806b99c0` | 物理：`get_def` 后减 fixed（`0x1806b9a38`）、与零 Max（`0x1806b9a5e`）、乘 (1-ratio)（`0x1806b9a89`）、从攻击量减去结果并与最低伤害比较。 |
| 同上后继 `0x1806b96fd` 的 `0x1806b9858..0x1806b9994` 法术分支 | 当前 RES 同样先减固定、Max(0)、乘 (1-ratio)，随后从100减去有效 RES、Max(0)、乘攻击量及0.01，最后和最低伤害比较。 |
| `BattleFormula..cctor #66436`、`0x1871b8ef8`、`0x1871b7f44` | 最低伤害系数为 0.05；法术单位转换为 0.01（记录浮点值及原字节）。 |
| AttackInfo 字段 / `CalculateCachedAtkDamageFromProjectile #80570` 后继 `0x180b6cd6e` | AttackInfo 只有 damageType/originAtk/atk/atkScale/atkAddition，没有每请求独立穿透输入。缓存 ATK helper 仍经公式读取保留来源的当前属性；transferSource=false 时置 source=null（`0x180b6cd86..95`），以 targetEvent=true、sourceEvent=false 调 #66419（`0x180b6cdb1..c2`）。 |

对普通非负攻击量 A，设 D 为目标当前防御或抗性、F 和 P 为对应来源固定和比例穿透有效值：

```text
D' = max(0, D - F) × (1-P)
物理 = max(A×0.05, A-D')
法术 = max(A×0.05, A×max(0,100-D')×0.01)
```

公式没有额外 `max(0,1-P)`，默认比例属性 [0,1] 下无区别；若范围覆写容许 P>1 且 D>F，负 D' 可增加输出超过 A。这是静态公式推论，不是已发现实际内容绑定／实测。在默认范围内，固定穿透超过防御／抗性不会产生负有效防御，也不会修改目标属性。

通用属性证据复用 Case39：四项均为默认零，固定 [0,无声明上限]，比例 [0,1]；同属性修正采用通用四层求值，而非在伤害公式逐个乘不同来源的穿透比例。普通公式不含独立的每请求穿透覆盖／附加参数，不能由本次证明任意特化入口也不存在该类机制。

原表配置：截取 `uniequip_002_bdhkgt`（截云 ART-Y）、`uniequip_002_meteo`（陨星 ART-Y）、`uniequip_002_amgoat`（艾雅法拉 CCR-X）的三档实际 TRAIT 选型。前两者黑板固定物穿100，后者固定法穿10。本次没有闭合各模组 Prefab 注册 Modifier 的具体层种；固定量及普通消费点支持在项目中建模为来源常驻穿透属性，不据描述推定原生写入层。

## 复查

从仓库根目录用于历史指纹匹配的客户端。若 uv 的锁定依赖缓存不可用，可使用已安装 Python+Capstone 5.0.7 执行同一工具脚本。Archive 选择器记录五个且仅五个相关后继块，不展开复核无关分支。

```sh
skill=.agents/skills/arkbattle-native-research
game="$HOME/.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights"
batch=docs/research/evidence/p1f-penetration-20261210
export UV_CACHE_DIR="$PWD/.cache/uv"
uv run --locked "$skill/scripts/replay.py" "$batch" --game "$game" --out /tmp/p1f-penetration-replay
```

表摘录的选择范围：原文件 `assets/arknights-game-data/zh_CN/gamedata/excel/battle_equip_table.json`、镜像提交 `9a71210244df6a1db918b9637a43418c4727a5fd`、文件 SHA256 `9442f13c6266e31e0fdfa952972ef876683e8a335879a461483da08499561cf4`。对每个上列模组 ID，查询 `/<模块ID>/phases/*/parts/*` 且 `/target == "TRAIT"`；每条准确 Pointer 及原摘录在 module-traits.json。

```sh
for id in uniequip_002_bdhkgt uniequip_002_meteo uniequip_002_amgoat; do
  python3 "$skill/scripts/config.py" assets/arknights-game-data/zh_CN/gamedata/excel/battle_equip_table.json --out "/tmp/$id-penetration.json" select "/$id/phases/*/parts/*" --where /target '"TRAIT"'
done
```

归档整理：仅清理 `block-0x1806b96fd.asm`, `block-0x1806b9bb1.asm` 的行尾空白，指令与地址内容不变。
