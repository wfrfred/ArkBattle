# 炎息、乱火与两套术师模组

玩家可见升级条件、数值与效果见 [PRTS 艾雅法拉](https://prts.wiki/w/艾雅法拉#天赋)。配置镜像固定为 `17759cc8cdf37388414145d16262a3a06f3ab25e`，其中 `data_version.txt` 为 `v078/rel78.0`, Change 124981。角色、装备及潜能数值来自 `char_180_amgoat`、`uniequip_002_amgoat`、`uniequip_003_amgoat`。两模组均精二 60 级可用，一至三级分别要求 0%、50%、100% 信赖。本目录保存三份完整 Buff 模板以及所用角色和装备组件的节选。安装客户端与配置镜像独立取样。原生地址对应 `native.json` 中 DLL 与 metadata 的 SHA-256。

| 机制 | 实际绑定与普通单人分支 |
| --- | --- |
| 炎息（含 X1、Y） | 精一 +7%，精二 +14%，潜六各再加 2 个百分点。`Talents/1` 的 `GlobalAuraAbility` 附着时扫描已有单位，并监听出生。友方 DEFAULT、普通职业掩码 32、包含自身，忽略普通禁选与禁疗，仍检查同阵营禁选。TargetValidator.Validate 将 `checkExtraProfession=false` 传入 VerifyTarget。ATK 是同层叠加的直接乘算。同组用 `atk` 排优先级，来源移除时撤销。 |
| 炎息的再检查 | `GlobalAuraAbility.DoSetData #94179` 读取 `_forceTick`，此 Prefab 为 0，0x180fa9875 把目标刷新定时器标无效。`OnTick #94195` 的另一条 30 tick 路径只在 `BattleController.isOnline` 为真时执行 `_UpdateTargetMap`。`DefaultGameMode.get_isOnline` 的普通分支 0x180c9fa0c 返回 false。`DoAttach #94180` 依 `_clearBuffsWhenDisappear` 决定是否监听宿主消失，此处为 0。在当前普通单人、同地图层场景，进入时获得的加攻会保留至效果离场。之后的禁选或暂时消失不触发周期复验。 |
| X 模组 | 全级固定无视 10 法抗。X2/3 的 `DeckBuffTalent` 以原始职业掩码 32 选卡，覆盖键为 `amgoat_t_1`，替换场上天赋。自身不需要部署。卡牌生成的术师获得 +18%/+22%，潜六 +20%/+24%。`DeckSelector.Verify #67162` 查 Card.data 原职业。普通卡上 Buff 向单位转交见[案例 24](../../../cases/24-deployment-cost-and-supply.md)。无卡来源的场上单位不经过这条转交路径。 |
| 乱火 | 精二每次定位触发，潜一、二技力 7 至 15，潜三至六为 10 至 19。`amgoat_t_2` 顺序为随机采样、非强制 ModifySp、结束 Buff。RandomSetter 在 FP 两端间采样。SP 作为 FP 写黑板，ModifySp 读取整数。GetIntOrDefault → TryGetInt 的正数转换经过向下取整。 |
| Y 模组 | 全级从 `v035_common_addsp` 的 `ON_CALCULATE_DAMAGE` 检查目标精英／领袖档，满足即向来源非强制增加 1 SP。此模板没有攻击类别分支。是否进入此事件取决于本次伤害来源计算路径。即使命中稍后被无敌拒收，此前已经触发加技力。技能生效期间仍服从外部 SP 增加限制。 |
| Y2/3 强化乱火 | 定位时 `CheckEnemyLevelMaskInRange` 取当前模式范围、根格、朝向，在敌方 DEFAULT 两种运动层中检查存活的精英／领袖。`FindTargetsInBox_DISPOSE #75377 → CheckContainsPosition #75393` 用旋转后的格子集合查目标根格。`enableAdvancedOptions=false`，普通禁选、隐匿及无敌不排除。此处没有普通攻击 Selector 的迷彩判断。满足条件时两个上界减 `factor=1`，不抽样。不满足时先抽 SP，再单独抽攻速并截成整数，Y2 的攻速区间为 [0,1)，Y3 为 [6,16)。攻速为此次在场期间的加算，来自无限时长子 Buff。 |

`CheckContainsPosition` 对特定原生敌人还会遍历 `Enemy.rootSubTiles`，将各子实体的格坐标与同一集合比较。当前可构造的项目敌人只有单位位置，根格判定覆盖现有敌人。项目没有原生多根格敌人及跨地图层切换。本次未加入对应领域。这里只核实静态 fallback，未执行运行时 XLua 分支或实机录像比对。

## 复查

从仓库根目录使用 `.agents/skills/arkbattle-native-research/scripts/config.py`，对 `assets/arknights-game-data/zh_CN/gamedata/battle/buff_template_data.json` 分别用 `select /amgoat_t_2`、`select /amgoat_e_t_2`、`select /v035_common_addsp` 重取模板。三份 `*.json` 原件同时保存查询及输入指纹。

`prefabs.json` 给出两个 Bundle 的路径与 SHA-256、CAB、PathID 与对象指纹。`assets.py <bundle> --file <CAB> --object <PathID> --out <scratch>` 可重取单个原始对象。投影使用[既有 type-tree 解码器](../../attack-way-20261118/extract_aak_fuze_prefabs.py)的 `helper.decode`，装备包取 PersistentData 版本，外部 MonoScript 取同一 CAB 标识的安装包。`native.py disasm <index>` 与 `native.py disasm-at <address> --max-bytes <length>` 用于复核 `native.json` 所列方法与分支。节选保留关键的实际指令，不代表完整方法体。
