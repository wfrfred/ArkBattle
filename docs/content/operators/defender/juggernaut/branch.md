# 折桠（`char_4207_branch`）

## 支持范围

- 支持普通攻击、绝食特性、天赋简易包扎、S1 绝境抵抗、S2 生存决心及 UNY-X 模组三阶段。按原表解析精英、等级、潜能、信赖与技能等级。
- 见[实现](../../../../../src/content/operators/defender/juggernaut/branch)及[测试](../../../../../test/content/operators/defender/juggernaut/branch.test.js)。

## 关键机制与依据

- `character_table.json`、`skill_table.json` 与 [PRTS 折桠条目](https://prts.wiki/w/折桠) 对照确认：S1 为受击回复、手动激活，持续 12 秒。防御倍率按黑板 `def`（等级 1～专三为 +60%～+120%）直接乘算；`one_minus_status_resistance=-0.5` 表示 50% 状态抵抗。
- S1 将抵抗作为标准独立 Effect 安装（而非 DEF 增益内部组成项），绑定本次 Activation Lifetime；效期为 INFINITE、自身不可抵抗。在持续期间依现有 Core 规则缩减宿主可抵抗 Effect 的剩余时间，既适用于激活前已有 Effect，也适用于之后安装的 Effect；激活结束移除独立抵抗，DEF 增益同时撤销。不改变普通攻击。
- 天赋键 `hp_ratio`：精英 1 为 40%、精英 2 为 50%，潜能 5 各多 10%；精英 0 不安装天赋 Hook。技能结束时按当时有效 MaxHP 计算一次自疗，且仍需宿主存活并 ACTIVE。绝食特性屏蔽普通治疗选敌，而非自疗本身。
- 默认正反面 Spine `Attack`（本地资源 `assets/spine/assets/spine/op/char_4207_branch/{front,back}/char_4207_branch.skel`）通过 AUE `readSkeleton`、`animationTimes` 核对：主段长度 46/30 秒，`OnAttack` 位于 22/30 秒。原表基础攻击周期 1.6 秒，沿用公共近战攻击时序和阻挡优先目标选择。

### S2 与模组补核（2026-12-04）

固定原表镜像 `17759cc8cdf37388414145d16262a3a06f3ab25e` 与本机客户端的静态配置。[PRTS 折桠](https://prts.wiki/w/折桠) 是社区互证，不作为原生指令路径证据；本节未运行客户端或核实 XLua 特化。

### S2 生存决心

- `skill_table.json#/skchr_branch_2/levels`：手动、TIME 回复，持续 15s；ATK +80%～+150%、DEF +30%～+50%，初始 SP 0～5、消耗 18～24；`not_combat=5`，范围 `x-4` 是以自身为中心的 3×3 地格。技能范围不是普通攻击范围。
- 真实技能配置安装 `branch_s_2`，其开始模板建立依附于技能 Buff 的无限期一次性标记 `branch_s_2[first]` 再切换到 mode 1，结束切回 mode 0；并非激活时直接对周围施加战栗。mode 1 的复合攻击选择器先提供 FirstAttack，再提供普通群攻；FirstAttack 的资格依赖前述标记，允许无目标发起。该标记在 FirstAttack 的 ON_CAST_START（配置事件 2，参见[既有事件取证](../../../../research/evidence/skill-parameter-formulas-20261029/duration-native.json)）清除，故前摇中断不应重新获得一次机会（静态普通分支推断）。
- FirstAttack 等待 `Skill_2_Begin` 的攻击事件，再触发额外 Ability `SpAttack`。实际 SpAttack 使用范围选择器、敌方＋地面＋普通对象、无目标数限制，加载 BuffDB 的 `disarmed_combat`，而非造成 HP 损伤。原生 [Case 08 §9](../../../../research/cases/08-action-eligibility-and-interruption.md#9-战栗的启动门槛与-buff-中断2026-12-04-补核) 已区分战栗的持续启动限制和施加时的阻挡攻击中断；这里确认了实际内容引用链。
- 后续攻击使用 `Skill_2_Loop`，目标选择为阻挡优先并按范围补足，目标数上限支持当前有效阻挡数、至少 1（`_limitTargetNum=false`、`_limitedMaxTargetNumToBlockedCnt=true`、`_allowZeroBlockCntLimit=false`、`_postFilter=4`，沿用 [Case 33](../../../../research/cases/33-targeting-and-targetable-pipeline.md) 已核对的选择器政策）。不应把效果解释为只允许伤害已被自身阻挡的目标。
- 本地默认 Spine 正反面均为 30fps：普通 Attack 46 帧、释放 22；S2 开头 30 帧、释放 18；S2 持续攻击 46 帧、释放 24。三个实际攻击组件均设置 `_maxAnimScale=1`、`_preDelay=0`，普通攻击现采用相应上限 1。复合 Ability 配置 `_coolDownAbilityIndex=0`、`_clearInternalCooldownWhenFinish=true`、`_resetSubAbilityCooldown=true`；因此开头与后续攻击不是两个各自可以无条件立即开始的攻击周期。具体项目时序遵循已有 [Action timing](../../../../research/cases/07-action-timing-and-animation.md) 与模式切换契约，不追查同帧差异。

### UNY-X 模组

固定表 `battle_equip_table.json#/uniequip_002_branch/phases` 与实际模块 Prefab/Holder：

| 阶段 | HP / DEF 固定成长 | 阻挡来源减伤 | 技能期间 DEF 乘区 | 结束自疗（基础 / 潜能5） |
| --- | --- | --- | --- | --- |
| 1 | +210 / +35 | ×0.85 | 无 | 保留原天赋 50% / 60% |
| 2 | +300 / +53 | ×0.85 | +15% | 60% / 70% |
| 3 | +385 / +68 | ×0.85 | +18% | 70% / 80% |

- 模组特性 `branch_e_002_tr` 在 ON_TAKE_DAMAGE（[接收阶段配置](../../../../research/evidence/reception-stages-20261115/content/programs.json)：事件 10、默认优先级 0）检查本次 Modifier source 是否正被自己阻挡，再执行 DamageScale，未设置伤害类型／途径条件。按受伤时关系判断，不是阻挡数大于零即全局减伤；不另创固定／实际 HP 变化的结算规则。
- 技能期 DEF 不是改写原天赋的 `hp_ratio` 或 S1/S2 黑板；阶段 2/3 另有隐藏天赋 `10_root`，由 `branch_e_002_skill` 在 ON_SKILL_START 创建 DEF MULTIPLIER 派生项并在 ON_SKILL_FINISH 清除。普通天赋仍由 `TALENT_DATA_ONLY` 候选覆盖，采用相应潜能增量。现有 `resolveTrait`、`resolveTalents`、属性解析及生命值接收 Hook 足以承载。

### 实现与验收

- S1/S2 用构造期判别分派。S2 开场 Action 复用公共目标无关的时序／释放程序，允许无目标启动，释放时再做 3×3 选择，不虚构占位目标；群攻沿用普通攻击范围、阻挡优先并补足选敌。
- 战栗普通免疫通过宿主 enable 规则；战栗不属于状态抵抗的默认期限缩短标志，使用 150 Tick 的固定期限。实际 `disarmed_combat` 的施加中断应在已被阻挡且免疫未抑制时，按目标 Combat Ability 对应 Action 身份取消。现有猎狗的唯一攻击和弩手的独立 melee/ranged 已有足够区分；不能用 ATTACK_BEHAVIOR 一律取消弩手的远程攻击。该中断是 Content 程序，不改基础 tremble。
- 模组阶段1 的阻挡来源减伤与泥岩同类，独立于泥岩护盾业务，由不屈者共享的接收 Hook 表达；阶段2/3 用独立技能期 DEF 贡献和已覆盖的自疗数值。无需增加 Core Capability。
- 验收重点：无敌人时开头仍执行；释放前进入/离开范围；战栗免疫与被阻挡资格；开头被打断不重试；群攻与两阶段周期协调；技能结束清理；三个模组阶段数值、潜能及不同来源减伤。

### 配置定位

客户端路径相对 `Arknights_Data/StreamingAssets/AB/Windows/`。本节仅记录用于判断行为的字段/对象选择，不归档完整 Prefab 或表现资产。

| 来源（SHA256） | SerializedFile / PathID |
| --- | --- |
| `charpack/char_4207_branch.3ea8ba.ab` (`19743dee5eadfbdaac7ce209695eff9ee311ccb0b6b5b1c81863037cd30311ae`) | CAB-fde414dddcfd5b73478f34338ec5747a：普通 Attack -2471458536064813798；复合攻击 1684793680296146202；FirstAttack -1686242165713930982；标记检查 -4473159280646621926、清除 -3970810775685696230；群攻 7215375809503622426、选择器 -8668370091982392038 |
| `battle/prefabs/[uc]skills.9ad938.ab` (`7446dd7126fe46e427768c291da9e4e91ae21249d06002dd4d43370995e204a0`) | CAB-e39773c4d1462aefe0ea30134bbccdbb：S2 配置 7682073962776706516；技能 Buff 4025951634370608596；SpAttack -6657771280588522028；选择器 -141073971959087660 |
| `battle/prefabs/[uc]equips.77da25.ab` (`48dc9bb913127c922254c3cd2c60a56ac11ebcabe539746ceffb9da8be18408f`) | CAB-7e3af38637f0d056d61e3e709179a7d1：阶段3特性 88657330610496918；阶段2隐藏天赋 -715253144455751598、Buff -8603304304989710254 |
| `config/buff_template_holder.53b453.ab` (`68898e5ca657dffd4e9585c51688fd07aa5526d3dfed426a4f64cb1c1cb1251d`) | CAB-7983df61b3ae63c96fb4e076fc3d80af / 6070581171229484677：模板 6136、6137、6138 |

复查按 [配置调查脚本](../../../../../.agents/skills/arkbattle-native-research/references/configuration-workflow.md) 对上述对象提取，再用既有 `attack-addon-order-20261102/content/decode_content.py` 的树读取器解析目标字段。技能表 SHA256 `b6559b845efea6042e23f1d976185f12e13de3d749464543f5c2c17a7d2fa280`，范围表 `4d974598394630a1ad465b954321254397f514c7fb26cba944d320ac18b874d0`，战斗模组表 `991ce1a8cd76682704b7e95fb71de8c726fd9ff62038a2da31b8a3870dc48055`。

## 取舍与未核实项

- 普通抵抗的期限扣减及麻痹专用掉层时钟均由标准机制统一处理；首周期的原生静态采样边界见 [Case 25](../../../../research/cases/25-elemental-burst-recovery-timing.md)。
- S2 开场与持续攻击使用独立 Action 定义，开场 Action 消耗本次 Activation 的单次机会，结束或打断时将攻击周期（包含中断追加的恢复时间）交给持续群攻；技能开始／结束切换模式并重置对应攻击时钟。
