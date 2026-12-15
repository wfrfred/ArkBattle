# 旅骨

## 支持范围

- 普攻、S1/S2、第一天赋及 ALC-X（`uniequip_002_hbound`）全阶段；普通高台部署、返费。
- 分支验收：[炼金师](../../../../../packages/battle/test/content/operators/specialist/alchemist/alchemist.test.js)；个体验收：[旅骨](../../../../../packages/battle/test/content/operators/specialist/alchemist/homebound.test.js)。

## 关键机制与依据

- **普攻及炼金单元**：实际 Default RangedAttack 的 `_damageType=1`，普攻对地／空造成物理伤害（速度 15、寿命 10 秒），保存整轮命中率判定。S1/S2 手动自然回复，优先范围内地面敌人，否则前方向范围内最远有效地格投掷；单元飞行速度 10，落地后固定位置，持续期及接触范围来自原表。离场后单元、缓存攻击力与全部接触效果独立留存。ALC-X 在任意友方炼金单元弹道存在（含飞行）时加自然 SP 恢复速度，不按数量叠加。依据 [PRTS](https://prts.wiki/w/旅骨)、[补核配置与 Holder](../../../../research/evidence/3c-mechanisms-20261209/README.md)、[Case 38](../../../../research/cases/38-damage-classification-and-permissions.md)。
- **S1**：按原表充能上限支付一次技能（M3 为两份），动作结束即恢复 SP 回复，无需等待场结束。每位接触地面敌人独立获得移速最终倍率降低及周期法伤（M3 半径 1.5，持续 10 秒，伤害倍率 0.8、移速倍率 0.5）。同场重入重新计时；重叠场的慢速及伤害各自独立，非标准停顿。
- **S2**：基于同一投掷机制（仅一份充能），每个接触者有独立基础周期法伤（M3 半径 2，持续 35 秒，伤害倍率 0.2）；接触开始和此后每 0.1 秒检查实际重量，达到 3 或以上时额外安装独立慢速与法伤子项（M3 伤害倍率 1.8、移速倍率 0.3），跌破时移除，重新达标时子项重新起算，不改基础伤害时钟。两类周期均首次 0.9 秒、随后每秒一次，使用发射时攻击力快照，BUFF／NONE，来源空且保留原施法者击杀归属，不继承攻击轮判定。非 Shiftable 者按轻型处理。
- **第一天赋**：仅自身技能场接触的地面敌人受物理、法术命中率最终倍率降低，重量 >=3 切换重型降幅；接触开始立即判断、此后每 0.1 秒复查实际重量。天赋候选各属具体场，同名天赋不叠加、不随施法者离场结束；移除赢家后剩余候选按各自已更新的重量降幅竞争。依据 [Case 01](../../../../research/cases/01-buff-installation-and-parent-scope.md) 与补核 Holder 6414/6415（有效负比例）及 `_CalculatePriority` #66765（绝对值优先级）。
- 分支共享程序：[普攻及选敌](../../../../../packages/battle/src/content/operators/specialist/alchemist/attack.ts)、[手动投掷](../../../../../packages/battle/src/content/operators/specialist/alchemist/manual-throw.ts)、[独立接触法伤](../../../../../packages/battle/src/content/operators/specialist/alchemist/dot.ts)；减速、重量条件及第一天赋保留专属实现；[S1](../../../../../packages/battle/src/content/operators/specialist/alchemist/homebound/s1.ts)、[S2](../../../../../packages/battle/src/content/operators/specialist/alchemist/homebound/s2.ts) 分别在装配时选定慢速 DOT、基础 DOT 加重型子项，并按天赋解锁选择接触命中率程序，共享本体投掷时序与场参数。

S2 与第一天赋的重量检查各自按 [ACTIVE Tick](../../../../architecture/effect.md#周期与世界时间) 计时。同一接触实例停用后再启用时立即复查重量，后续检查沿用停用前的余量。离开范围后重新进入会建立新接触，从头计时。

## 取舍与未核实项

- [PRTS 旅骨](https://prts.wiki/w/旅骨) 的同名天赋说明取较高最终倍率（较小减益），与当前 11-24 客户端 Holder 按 `effective_hitrate` 负值绝对值计算优先级、CompareTo 高优先级优先的静态证据冲突。项目已明确采用**较大降幅**竞争；命中率属性贡献分组而非停用候补 Effect，因此候补重量检查保持推进。原生覆盖候补是否更新、运行时 XLua 与实际游戏表现尚未核实，不宣称实机结论。
- 两技能实际 HitEnemy／HitTile 及普攻均 `timeMode=0`、`waitForAttackEvent=1`、`maxAnimScale=1`，无额外 preDelay/escapeTime。当前 `char_4232_hbound.ab`（SHA256 `6b5cdf658a31458627e0a1e54a03f1d84315e3c794d6ff94e611ae5d4ef1912d`）动画 mapper 8399394475426802855 的 Attack、Attack_Down、Skill_1/2 authored speed=1；同 CAB-773666d230e8e0002b0c6b484c4ff647 两方向战斗骨骼 526174265265561024／4515128114381423133：Attack 原长 45 帧、Skill_1/2 原长 40 帧，均第 13 帧释放（30FPS）。实际子能力配置为释放条件证据，动画资源只用于确定时序输入；技能场不作逐笔攻击失手判定。
- 沿锡人的固定落点、输入记忆位置、二维接触采样与每目标独立时钟政策，不复刻视觉挂点及帧内次序差异。
