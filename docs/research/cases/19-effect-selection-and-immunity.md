# Effect 索敌与异常免疫

研究日期：2026-10-21。本轮核对“为施加效果而索敌”的实际需求、索敌排除与施加／生效免疫的区别；不设计或实现新的 Effect API。

证据来自本机客户端的原生 C# fallback 和实际 Prefab，没有执行实机注入或核实活跃 XLua 替换。二进制身份、精选指令、内容配置及校验值见 [manifest.json](../evidence/effect-immunity-20261021/manifest.json)。

## 1. 为施加状态而排除免疫目标，确有实际内容

### 爱丽丝二技能：免疫者不占两个名额

实际配置闭合：

```text
Iris S2 的 RangedAttack
  → AdvancedSelector：postFilter=31，maxNum=2
  → projectile_chr_iris_s2_1
  → 结束附加 Buff iris_s_2[sleep]，abnormalCombos=[SLEEPING]
```

原生调用链：

```text
AdvancedSelector.OnPostFilter [74238]
  → FilterUtil.Filter [74633]
  → FilterFunc 31 [74679]
  → Attributes.CheckAbnormalComboImmune(SLEEPING)
       ├─ 免疫：丢弃候选
       └─ 不免疫：计算排序权重，竞争两个名额
```

闭合泛型的派发体确认：FilterFunc 返回 false 后直接进入下个候选，跳过堆插入及 k 个名额裁剪。因此不是“先选两个，再让睡眠施加失败”。普通攻击仍可选中该免疫者。

定位：`FilterUtil._Filter_HatredDesExcludeImmuneSleeping` [74679] `0x1809dd850`；`0x1809dd8ea` 调用 `CheckAbnormalComboImmune`；泛型 `Filter` 体 `0x1844f9140` 中 `0x1844f938b` 的失败分支跳过名额处理。枚举值与泛型映射见 [selection/REPORT.md](../evidence/effect-immunity-20261021/selection/REPORT.md)。

[PRTS 爱丽丝页面](https://prts.wiki/w/Iris) 也明确记录二技能无法选择沉睡免疫或已沉睡的目标。此处 Wiki 用于交叉核对；“免疫者不占名额”的执行顺序依据原生指令与真实限额配置。

### 卡夫卡一技能：睡眠与伤害不共用一条资格

实际睡眠子动作使用相同的 Filter 31；后续伤害选择器的 postFilter=0，未采用这项睡眠免疫排除。不能把“对睡眠免疫”统一解释成“整个技能不能选中”，也不能要求所有附加控制的攻击先排除控制免疫者。

实际配置与路径见 [content/REPORT.md](../evidence/effect-immunity-20261021/content/REPORT.md)。

## 2. 光环确实索敌，但不一定检查传入 Effect 的身份

### 爱丽丝的原生 Purpose 补核

不能把下述光环配置中的 purposeMask=0 泛化为爱丽丝二技能也使用 NONE。其实际组件是 RangedAttack，父类为 AbstractBasicAttack；后者的 `GeneratePurposeMask` [90311] 在 `0x180e9ae11` 调用基础生成逻辑后，于 `0x180e9ae16` 执行 `or eax, 1`，即附加 DAMAGE 位。睡眠免疫仍由 Filter31 独立查询，未变成一个 EFFECT Purpose。这一结论针对原生生成路径，未核实活跃 XLua 替换。

实际技能 Prefab 包含：

| 内容 | 验证器／配置 | 已证实的含义 |
| --- | --- | --- |
| 空 S2、浊心斯卡蒂 S2／S3 鼓舞 | FilterBuffTargetValidator，排除 immune_to_encourage，purposeMask=0 | 通过目标当前标记排除，不依赖入站 Buff ID |
| 闪灵 S3 防御光环、夜莺 S3 法抗光环、空 S1 睡眠光环 | 普通 TargetValidator，purposeMask=0 | 纯效果目标选择不需要 DAMAGE／HEAL Purpose |

`FilterBuffTargetValidator.Validate` [75545] 先检查普通 TargetValidator，再调用 `Entity.CheckOneOfFilterBuffs` [66604]；后者遍历配置的键并调用 `BuffContainer.ContainsBuff`。`_excludeKey` 控制是否反转结果。它不是试装一个新 Buff，也没有从 TargetRequest 读取被施加的 Effect ID。

空和浊心斯卡蒂的实际 Character Prefab 都通过 `commonAbilities → PassiveBuffAbility` 添加 `immune_to_encourage`。该标记的模板为 empty，属性／异常免疫／异常抗性数组为空。这里的已证实路径是内容标记配合光环 Filter；不能仅凭这个名字把它当成通用施加层免疫，也未穷尽所有热更新或硬编码消费者。

定位与具体 PathID 见 [root/REPORT.md](../evidence/effect-immunity-20261021/root/REPORT.md) 和 [content/REPORT.md](../evidence/effect-immunity-20261021/content/REPORT.md)。

## 3. 拒绝整个 Buff 与抑制异常生效是两种机制

原生至少区分以下行为，不能全部翻译成 `canInstallEffect(): boolean`：

| 行为 | 原生证据 | 粒度 |
| --- | --- | --- |
| 安装前拒绝 | NewBuff [65310] → _CheckThroughBuffAbnormalAnti [65363]；传入 abnormalFlags 任一被目标 GetAbnormalAnti 禁止即拒绝 | 整个输入 Buff，在 Reset／OnStart 前返回 null |
| 移除已有异常 Buff | 安装带 abnormalAnti 的 Buff 后，_FilterBuffAbnormalAnti [65367] 检查旧 Buff；交集成立则 MarkFinish | 整个相交旧 Buff |
| 异常免疫 | Attributes.GetAbnormalFlag [64279] 等查询按当前免疫状态抑制异常结果 | 异常状态的有效性，不等同于删除或拒绝整个 Buff |

因此，一个复合 Effect 中某项异常不生效，不足以推导该 Effect 的其余状态、回调和生命周期都应该消失。实际模板及上述指令见 [immunity/REPORT.md](../evidence/effect-immunity-20261021/immunity/REPORT.md)。本轮不要求复刻 Anti／Immune 的内部命名或计数存储，只要求后续模型保留已证明的行为区别。

## 4. 结论与项目对应

选择名额前排除免疫者、拒绝整个 Buff、移除旧异常 Buff和抑制异常生效是不同原生语义。睡眠 Filter 查询异常资格，鼓舞 Filter 查询当前内容标记，均不能用入站 Effect Definition ID 统一代替。

这些结果不决定项目是否采用原生 Purpose、Anti／Immune 枚举或一套通用施加流程。项目选择与 Effect 边界见 [Targeting](../../architecture/targeting.md)和[Effect](../../architecture/effect.md)；具体机制仍须在选择、施加与生效各自适用的时点读取资格。


## 5. 沉睡组合与局部豁免（2026-12-04 补核）

固定原表 `17759cc8` 的 `gamedata/buff_table.json` 中，`sleep` 的异常组合为 SLEEPING、模板为 empty，LIMITED 期限由 sleep 黑板提供。它不是单独的 DOZE（小睡）标志；后者有自己的配置。[PRTS 异常效果](https://prts.wiki/w/异常效果) 的异常组合说明将沉睡描述为无行动能力、无敌与不可阻挡。

既有[目标资格原生材料](../evidence/targeting-pipeline-20261109/qualification-sources.json) 的 `Entity.get_isInvincible` #67513 在 0x180737779–0x180737781 查询 flag5；[伤害标志消费者](../evidence/resource-mechanisms-20261114/damage/flag-callers.json) 的 `IsUnhurtableWithModifier` #67664 使用同一异常标志。SLEEPING 参与有效无敌判断，不能仅视为目标不可选；但瑕光相关 flag8 的局部接收豁免还会暂时屏蔽 SLEEPING 并检查剩余 TargetFree（0x1807275a1–0x180727607），并不等于忽略所有无敌或其他使目标不可受影响的条件。[Case 33 的睡眠选择](33-targeting-and-targetable-pipeline.md) 与 [Case 38 的伤害许可](38-damage-classification-and-permissions.md) 也区分选敌与本笔接收。

项目的 `sleep` 用独立控制、Blockable、受选和 HP／EP 接收 Restriction 表达组合。普通无敌查询显式识别该 ACTIVE 组合，因此普通缴械按既有无敌例外暂停；不同来源独立撤销。沉睡专属受选与伤害限制保留独立身份，允许实际内容用已有选择／ApplyOptions.ignore 仅豁免对应项，不越过独立无敌、其他异常或宿主生命周期。原生瑕光豁免所需的额外残余 TargetFree 条件由该内容接入时核实并组合，本轮不假称已经完成该技能。自主移动及普通行动停止、解除阻挡，HP LOSS／直接资源调整等仍按所属领域契约；不把沉睡等同于强制位移免疫。异常免疫、反制、抵抗不在本次支持范围。

## 6. 寒冷／冻结的派生属性与升级（2026-12-04 补核）

固定原表镜像 `17759cc8` 中，敌对我方的 `e2c_cold` 同时携带 COLD 标志和 −30 攻速属性；我方对敌人的 `c2e_cold` 则只有异常标志，−30 攻速在独立的 `c2e_cold[debuff]`。敌方冻结的 −15 法抗同样在独立的 `c2e_freeze`，并非 FROZEN 标志本身的属性。[PRTS 异常效果](https://prts.wiki/w/异常效果) 为社区交叉参考，免疫与属性之间的依赖应查实际配置。

本机 2026-12-04 读取的 Holder（准确来源、指纹、选中模板和复跑方式见[证据批次](../evidence/cold-freeze-immunity-20261204/README.md)）直接确认：

- `c2e_cold` 在启用、异常标志变化及后置启用事件检查 COLD 有效性；不成立即结束攻速派生 Buff，无冻结 Holder 且有效 COLD、未有派生项才创建；存在 Holder 且有效 FROZEN 时也结束该攻速派生项。
- `c2e_freeze[holder]`、`c2e_freeze[double_cold]` 在启用和异常标志变化时检查 FROZEN，有效且未有派生项则创建 `c2e_freeze`，否则在标志无效分支结束派生项。
- `e2c_cold` 的开始动作检查已有寒冷／冻结 Buff 及 FROZEN 非免疫，才创建冻结并结束寒冷；没有按 COLD 有效性移除本体攻速属性的对应事件。
- `immune_common` 的实际派生项是普通 Immune(FROZEN 等)，不含 COLD 或 Anti。

结合第 3 节的原生普通 Immune 查询和 modifier 启用路径，推断标准敌方寒冷／冻结免疫可撤销对应派生属性，但单独 COLD Immune 不足以撤销标准我方寒冷本体中的 −30 攻速；冻结免疫对我方寒冷升格另有显式条件。Anti 拒绝／结束整个 Buff 与此不同。这些是特定模板及已有原生机制的静态推断，未新增反编译、核实活跃 XLua 或穷尽其他施加／净化路径。

项目现有寒冷 Definition 统一处理敌我攻速属性，冻结 Definition 仅对敌方附加法抗减益，寒冷升级也未依据上述原生免疫条件完整分流。因而本轮暂缓提供声称精确原生语义的 `coldImmunity`、`frozenImmunity`；不能把直接禁用整个寒冷／冻结 Definition 当成完整原生普通 Immune 语义。以后接入时以实际敌我属性依赖及升格条件为验收依据。
