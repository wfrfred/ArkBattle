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

项目现有寒冷 Definition 统一处理敌我攻速属性，冻结 Definition 仅对敌方附加法抗减益，寒冷升级也未依据上述原生免疫条件完整分流。因而本轮暂缓提供声称精确原生语义的 `coldImmunity`、`frozenImmunity`；不能把直接禁用整个寒冷／冻结 Definition 当成完整原生普通 Immune 语义。下文进一步补核实际生命周期与升格条件。


### 寒冷／冻结的普通免疫补核

在已归档的 [2026-12-04 冷冻 Holder 与 BuffDB](../evidence/cold-freeze-immunity-20261204/README.md) 之外，本轮核对当前客户端静态 C# fallback（DLL/metadata SHA-256 见 [cold-state-resistance-20261204](../evidence/cold-state-resistance-20261204/README.md)）。CheckAbnormalFlag.Execute #102487 在 0x1811f4251 调用 Attributes.GetAbnormalFlag #65747；CheckAbnormalImmune.Execute #102493 在 0x1811f4747 调用 GetAbnormalImmune #65748。前者在 0x180683722–742 对普通 flag 检查免疫计数和配置 flag 计数，失败后才检查组合 flag。因而不能把免疫查询解释为配置 flag 的存在性或通用 Buff 停用。CheckContainsBuff 则跟进 Entity、BuffContainer.ContainsBuff #66855，以 key 相等及 isEnabled（0x1806d7b11–41）判定；CheckTriggerableBuffsByKeys 经 Entity 和容器检查 key、排除自己、尚未结束/停用及 triggerable 标志（0x1806d5bfb–c41），不查 COLD 或 FROZEN 有效性。

下表为标准模板在**只施加一种普通 Immune、没有其他内容净化或组合异常**的静态战术推断；不是实机录像。raw 表示实际还持有的配置异常项。

| 对象 / 情形 | 推断结果 |
|---|---|
| c2e（对敌人）单独寒冷，COLD Immune | COLD 无效，独立 −30 ASPD 派生结束；父 raw Cold 不因此结束。免疫解除后，若仍无自身 freeze Holder 且 raw Cold 未到期，可重新获得 −30 ASPD。 |
| e2c（对我方）寒冷，COLD Immune | COLD 无效，但本体 −30 ASPD 仍存在；两次寒冷升级看已启用的 Cold/Freeze Buff key，不要求 COLD 当前有效，故仍可进升级逻辑。 |
| e2c 已有寒冷或冻结时再施加寒冷，同时 FROZEN Immune | 开始动作的 FROZEN 非免疫条件失败，不创建或刷新冻结、不执行该转换路径结束寒冷的动作；新/旧寒冷按自身覆盖规则结算。原已存在的冻结 raw Buff 仍可计时、但控制被抑制。普通 FROZEN Immune 消失且该冻结未到期时，可再生效。 |
| c2e 两次寒冷配对时有 FROZEN Immune | 两个 triggerable raw Cold 可触发并各自派生 freeze Holder，不因免疫预先拒绝；若 COLD 有效、原 −30 ASPD 派生尚在，则 FROZEN 无效的分支不会结束它；−15 RES 与冻结控制均不生效。解除 Immune、Holder 尚存时可恢复冻结及 −15 RES，结束 Cold ASPD。 |
| c2e 原已冻结后新增 FROZEN Immune | raw Holder 尚存；冻结控制和 −15 RES 被抑制，但**不会必然恢复寒冷 −30 ASPD**：c2e_cold 的事件 24/30/32 只在“尚无自身 freeze Holder 且 COLD 有效”分支创建攻速派生；Holder 存在而 FROZEN 无效时既不创建也不结束攻速派生。其实际存在与先前是否被结束有关。这不同于以当前有效 flag 布尔组合重算固定属性。 |
| c2e 普通 COLD Immune 期间二次寒冷 | 可检查/触发已安装、triggerable 的 raw Cold；配对不以 COLD 有效为条件，FROZEN 未免疫仍可生效。 |

**c2e 配对的 raw 父项生命周期**：c2e_cold 为 disableOverride=true、LIMITED，triggerCnt=1；24/32 尾段触发自己与其他匹配项，各自的 ON_BUFF_TRIGGER 创建自己独立的 INFINITY derived Freeze Holder，并不结束原 Cold 父项。虽 CreateBuffById._finishDerivedBuffIfParentFinish=false，但 [Case 1 派生作用域](01-buff-installation-and-parent-scope.md) 已证实此参数只管绑定时父已结束的路径；活父成功绑定的子项后续仍随父 MarkFinish 清理。因此每个父的到期／净化均终止自己的冻结 Holder，普通配对没有干预时冻结有效期近似两父剩余期限的 max，但 Cold Anti 清父会级联清除其 Freeze Holder；直接 c2e_freeze[double_cold] 不经这两个 Cold 父，不能据此被 Cold Anti 清除。Frozen Anti 指向 Holder 而非其 Cold 父，同样不能统一为删除一件配对后冻结 Effect；两个 COLD 父的触发次数与各自计时仍独立；它们各按 raw COLD 的专属抗性消耗到期，不能改成按 raw FROZEN 专属抗性计时的单根冻结。当前 PAIR max 近似丢失上述反制、免疫与派生生命周期差异。Frozen Anti 净化 Holder 后的 ASPD 恢复还依赖移除及派生引用可见性；未实机验证。

普通 Immune 不等于 Anti；后者安装时拒绝含对应 raw flag 的整个输入 Buff，并结束相交旧 Buff。标准 c2e Cold 的 raw 父项与 Freeze Holder 是两个层次，Anti(FROZEN) 不等于拒绝 Cold 本体。e2c 的转换先显式判断 FROZEN Immune，而 CreateBuffById(e2c_freeze) 配置 _failIfNotAdded:false 后另有 FinishBuffsById(e2c_cold)，本轮闭合该节点：CreateBuffById.Execute #99564 在 0x1810f4bb7 调用 AddBuffById，随后 0x1810f4bf4–bfa 在 _failIfNotAdded（+0x1f）为 false 时直接返回 true，而不检查返回的 Buff 是否非空；IfElse.Execute #102826 调用 ActionUtil.RunActions，后者在 0x181299966–96e 记录当前节点的 bool 并继续下一个节点。因此只存在 FROZEN Anti（而无 FROZEN Immune）、已持有启用 Cold/Freeze 且创建冻结被 Anti 拒绝的标准 e2c 路径，仍执行结束 e2c_cold 的动作。当前 Core 的 admission 前置、拒绝转换并保留旧寒冷是项目语义近似，并非该原生路径等价。本轮不穷尽其他施加者、不核对活跃 XLua 或实机；免疫解除后的恢复只在对应仍留存的 raw 项和 Holder 上成立，不能恢复到期或已净化的实例。

**项目差距和路径（建议，不修改 Core）**：现有 applyCold 按 ACTIVE 身份查同类，PAIR 消耗旧寒冷只保留冻结，REFRESH 发现已有冻结会直接刷新；createCold 敌我共用属性输出，createFrozen 整件启用／控制和敌方减抗绑定。直接添加现有 immunity() 的 Definition-ID EnableRestriction 只能整件抑制，不能实现 e2c COLD 攻速独立、FROZEN Immune 阻止 e2c 升级却允许 c2e raw 配对，或 c2e Holder 历史导致的攻速不恢复。建议利用现成分层与内容程序：保留 raw Cold 施加实例/触发资格、冻结 Holder 与有效异常输出的区别；明确 e2c/c2e 施加方式（不要仅按当前阵营倒推出模板）；由独立控制/属性输出读取对应有效异常、保留各自生命周期和必要的“已触发/已移除攻速派生”状态。在 e2c 升格时单独查询普通 FROZEN Immune；Anti 保持安装/净化规则而不混入有效标志。建议回归测试上述表格、抗性撤销后恢复剩余期限、免疫多来源撤销、Anti 净化后不恢复等；无需复刻原生计数器或位图。



## 7. 强制状态抵抗的清除时点（2026-12-04 补核）

本次核对目的：区分 flag30 自身的通用即时／逐 Tick 清除和具体 Buff 开始动作中的显式净化。客户端静态证据、固定镜像和复跑方式见[强制状态抵抗批次](../evidence/forced-status-resistance-20261204/README.md)。

- **直接证实（N）**：当前普通 `NewBuff` #66824 在 Reset 后、登记及开始动作前检查整份 Buff 的 `isStatusResistable` 及宿主当前有效 flag30（0x1806db89a、0x1806db8c5），成立即回收输入并返回 null。不能将仅可抵抗的某个内部部分作为整份拒装依据。
- **直接证实（N）**：有独立的 `RemoveAllStatusResistableBuffs` #66832（0x1806ed7e8–0x1806ed802），遍历宿主容器，仅依据实例的 `isStatusResistable` 字段对匹配实例调用 `MarkFinish(true)`；并非先检查某一异常标志，也没有按 enabled、LIMITED、INFINITY 筛选。开始净化后的失效／最终结束时点沿用 [Case 01](01-buff-installation-and-parent-scope.md) 的 MarkFinish 与清理区分。节点 `FinishAllStatusResistableBuffs.Execute` #99707 经 Entity 入口调用它。此行为不同于普通 Anti 对特定 abnormalFlags 的交集判断。
- **直接证实（D）**：固定镜像 `17759cc8` 的 `status_resistable_anti` 是仅 flag30 的 empty 模板；`resistable_abnormal_flag_anti` 是分开的普通 Anti(STUNNED,COLD,FROZEN)。`char_resistable_abnormal_flag_anti` 在 ON_BUFF_START 先执行 FinishAllStatusResistableBuffs，再安装上述两个派生项。既有莱辛 S3 的实际 Prefab 绑定 `lessng_s3[anti]`，镜像同名模板也列出这三个连续开始动作。因此该类内容的即时净化并不依赖等待宿主下一帧，不应把具体程序的表现误认为 flag30 本身的启用行为。普通 Anti 仍可清除相交的不可抵抗实例，二者适用对象不能混同。
- **尚未闭合（G）**：[PRTS 异常效果](https://prts.wiki/w/异常效果)（页面参照 CN 2.8.01）还描述 flag30 每帧清除已有可抵抗 Buff。当前普通容器 Tick、Buff.OnTick/OnLateTick、结束检查和异常 dirty 分支均未找到该通用入口；已核直接清除调用来自显式节点、技能强启和 DialogState。异常 dirty 的 30 是事件 ID，不是 flag30。静态直接调用检查不能排除间接入口、其他分支或实际 XLua／运行时覆盖；不声称所有版本都没有逐帧清除。也没有证明单独 `status_resistable_anti` 提供者同步清旧。

**对项目的有限推断与验收**：保持 `resistableAnti` 的持续拒装；不可据此默认赋予同步 onEnable 或逐 Tick 清旧。实际需要即时净化（例如莱辛 S3）的 Content 可在安装程序显式结束本宿主全部可抵抗独立实例，并组合普通 Anti 与持续拒装；包括不生效候补、无限期可抵抗项、无异常标志但声明为可抵抗的项，不能削除独立不可抵抗父内部组件。净化时依现有 Effect 终止协调，防止强候补在清理中间意外启用；普通 Anti 与抵抗净化分别读各自资格。单独 flag30 的逐帧或启用清除只有在实战对照、补足原生明确入口或用户明确选择项目策略后才新增。

## 8. 专属异常抗性（2026-12-04 补核）

当前客户端原生 Buff._PreprocessDeltaTime #66776 @0x1806cda06 只在 m_isStatusResistable 时进入普通+专属抗性分支，当前静态配置/字段/指令见 [补核证据](../evidence/cold-state-resistance-20261204/README.md)。

- Attributes.GetAbnormalResistance #65755 对同一 flag 的来源值加和（0x180683a32/a58），结果按 flag 缓存。Buff.GetAbnormalResistance @0x1806c13c0 对已启用提供者返回指定 flag 配置值乘自身 stackCnt（0x1806c1433–148e），否则返回 0。
- Buff._GetAbnormalResistanceForThisBuff #66777 遍历**自身配置的 raw flag mask**（0x1806cbaed、0x1806cbbbf–c1f），取各 flag 专属抗性最大值，初值 0；非任意有效状态/宿主当前异常集合。空 mask 返回 0。由于不是 GetAbnormalFlag，被普通免疫抑制的 raw flag 仍参与匹配。
- 0x1806cda17 获取上述值、0x1806cda5e 取 oneMinusStatusResistance、0x1806cda7e–8c 计算二者剩余比例相乘、0x1806cdab2 Max 后 0x1806cdb37 用输入 delta 除以上述值。当前读取的常量 0x1871b7e0c 为 float32 的 0.001。

可抵抗 Buff 在该分支的计时公式：

S_f = Σ (有效提供者的专属比例_i,f × stackCnt_i)
R_b = max(0, 各 raw flag 的 S_f)
Δremaining = Δt / max(0.001, (1−R_ordinary) × (1−R_b))

普通抗性和专属抗性是不同乘区，**整体乘积只保底一次**，不是将两者各自 clamp 后计算两个倒数再相乘。空 raw flag 的可抵抗 Buff 仍吃普通抗性而不吃专属抗性；不可抵抗 Buff 跳过此两类抗性分支。后续 EP 恢复速度、减速等独立条件乘区另算，不能据此将专属抗性扩张到所有周期程序或麻痹独立掉层逻辑。

具体配置见 [“新绿” SFR17](../evidence/cold-state-resistance-20261204/tenaci-table.json)：固定原表 enemy_8020_tenaci 的 StatusResist 黑板为 duration=15 秒、abnormal_resistance=0.3、max_stack_cnt=4；当前 Prefab 通过敌人根 → Talents → StatusResist → PassiveBuffAbility 安装 enemy_tenaci_abnormal_listener。当前 Holder 的该 listener 模板（索引 1228）在 ON_OTHER_BUFF_START（36，原表同名事件）分别检查入站 MAIN_BUFF 的 COLD/FROZEN/STUNNED/FEARED/ATTRACTED/PALSY，创建各自限时 STACK 抵抗 Buff；后者启动事件使用 UpdateAbnormalResistanceModifier（索引 1227 模板，节点 #99696 从黑板读取异常种类/抗性比例），达到 max_stack_cnt 时附着独立普通 Immune，与抗性父项结束相连。该内容确有每种异常按层累加的需求；listener 不是通用只接收 resistable 的 ON_OTHER_RESISTABLE_BUFF_START 事件，而计时消费者仍需要本 Buff 可抵抗。此处不宣称已证明具体首次/第四次施加的同帧显示、所有黑板覆盖或阈值层叠调度。

2026-12-08 复核叠层需求：归档 [Holder](../evidence/cold-state-resistance-20261204/tenaci-holder.json) 的六条供应者分支均为 `maxValidStackCnt=-1`；当前原表镜像 `9a712102` 在 `battle/buff_template_data.json` 中的 UpdateAbnormalResistanceModifier 查询也仅发现该模板。上述 GetAbnormalResistance 指令直接读取实际 `m_stackCnt`（偏移 0x9c），不读取有效层数。保留 STACK 专属抗性；未发现该机制另设有效层数上限的真实内容，不据此扩展专属配置或声称穷尽全部 Prefab。

项目 resistance(ratio) 已支持同组最高普通抗性、独立 DURATION 的动态 rate，撤销后不改原始剩余量。当前没有按 raw 异常身份匹配的专属抗性；简单增加 1/(1−R_b) 的 RateContribution 会把两个乘区分别保底（结果错误），也无法表达同 flag 累加、多 flag 取最高。建议未来用同一状态抗性领域结算提供者集合与具体独立 Effect 的稳定 raw 机制身份，计算单个复合倒数并在一起保底；现成 rate 接口仍承载结果。非可抵抗、无 raw flag、多个来源、同/异 flag、抵抗提供者结束后剩余期限以及 0.001 整体下限都应成为用例。不因原生专用计数/缓存字段就在 Core 引入通用异常引擎。
### 补核后的项目接入

以上项目差距描述针对补核前的实现。后续已按两套模板区分真实 Definition、c2e Cold 的独立父期限与冻结 Holder、普通免疫和 Anti、独立可抵抗状态净化、普通／专属抗性统一求值。详细现行契约见 [Effect](../../architecture/effect.md)，回归见 [control](../../../packages/battle/test/core/effects/control.test.js)、[interventions](../../../packages/battle/test/core/effects/interventions.test.js)、[cold-resistance](../../../packages/battle/test/core/effects/cold-resistance.test.js) 与 [resistance](../../../packages/battle/test/core/effects/resistance.test.js)。单独 flag30 逐帧清除、Frozen Anti 清除 Holder 后的攻速恢复仍保留取证边界。

## 9. 标准异常身份与免疫范围（2026-12-05 补核）

本轮使用[固定镜像配置、单点原生证据及复跑说明](../evidence/standard-abnormal-immunity-20261205/README.md)，以及 [AbnormalFlag 枚举](../evidence/projectile-lifecycle-20261021/presence/abnormal-enum.json)、§3 的普通 Immune／Anti 算法、[PRTS 异常效果](https://prts.wiki/w/异常效果)。本次镜像为 `9a712102`，非昨日所见 `17759cc8`；当前读取的 DLL/metadata 与昨日单点研究同指纹。下表仅针对标准异常单独实例，不以 Buff 名称、效果文案或状态抗性布尔配置作为全部异常资格。

| 项目机制 | 原生身份及配置（直接证实） | 普通免疫与反制范围（算法应用） |
| --- | --- | --- |
| silence 沉默 | SILENCED 12，`silence` | 普通 Immune 只抑制沉默；Anti 拒装/结束含 SILENCED 的实例。内容可沉默天赋按有效沉默判断。 |
| tremble 战栗 | DISARMED_COMBAT 31，`disarmed_combat`；非 PALSYING | 普通 Immune 抑制持续攻击限制，Anti 拒装/结束。标准 Buff START 另有 CheckBlocked + CheckAbnormalImmune(DISARMED_COMBAT, unset) 后 InterruptEnemyCombat；并非持续 flag 或免疫撤销时自动执行的中断（Case08 §9）。 |
| bind 束缚 | UNMOVABLE 13（自缚另为 UNMOVABLE_PRIVATE 22）；例如 `glacus_s2_frozen` 仅 UNMOVABLE | 普通 Immune 和 Anti 针对显式 UNMOVABLE，不抹除此替代路径的自缚，也不构成强制位移免疫。 |
| sleep 沉睡 | SLEEPING，AbnormalCombo 0，`sleep` 只有 combo、无 ordinary flag | ComboImmune(SLEEPING) 使整个组合不贡献有效异常；不删除睡眠实例，普通 Immune/Anti 不因组合贡献相同 flag 就匹配它。普通 Anti 没有 combo 输入或 combo 净化路径，不能以 sleepAnti 宣称原生普通反制。 |
| sluggish 停顿 | 两份 `sluggish` / `sluggish[inf]` 都只有 MOVE_SPEED FINAL_SCALER −0.8，**没有普通异常身份** | 原生普通 Immune/Anti 对标准停顿不具适用身份；实际停顿免疫使用同覆盖组的高优先级空项（见下）。 |
| fear 恐惧 | FEARED 33（自惧 FEARED_PRIVATE 42 独立），`fear` | 普通 Immune 抑制有效恐惧的阻挡限制、替代路线的选择；Anti 拒装/结束相交实例。候选格快照由 START 注册，普通免疫不等于清除该注册；撤销免疫不应按新来源位置重采快照，精确 Cursor 重启内部历史不在本轮范围。 |
| attract 诱导 | ATTRACTED 41，例如 `abnormal_buff[attracted]` | 普通 Immune 抑制有效诱导的阻挡限制和路线选择；Anti 拒装/结束相交实例。目标格按具体施加时固定注册。 |
| paralysis 麻痹层 | PALSY 39，`palsy[stack]` | 普通 Immune 除抑制有效 flag，标准内容还在神经爆发加层和行动 START 创建触发时显式检查该免疫。Anti 拒绝或结束整个麻痹层实例。 |
| palsying 麻痹震颤 | PALSYING 40，`palsying` 为独立 0.5s，非麻痹父作用域内派生项 | 普通 Immune 抑制震颤控制，Anti 拒装/结束该实例；两者不等于 PALSY 免疫或反制。 |

**停顿例外（D/I）**：镜像 `immune_by_respawn_cnt` 中检查 `sluggish_immune=1` 后创建无限期、无属性或异常的 `common_sluggish_immune`，DEFAULT，overrideKey=sluggish，通过黑板 priority_flag=10 设置高优先级；标准停顿同 key DEFAULT，默认 priority=-1。危机词条 `enemy_patrt_5` 实际配置要求行军姿态爱国者获得该机制（相关危机路径未另核 Prefab）。结合 Case01 的覆盖队列，正常停顿免疫应通过该组的无减速高优先级贡献表达，而不是一种假造的 AbnormalFlag 或清除停顿的 Anti。与该词条同时配置的移动速度下限等其他内容机制独立。

**项目实现（2026-12-11）**：回归原生 Effect 覆盖组的实际有效身份：标准停顿与空免疫共享 DEFAULT 组 `control/sluggish`；免疫胜出时停顿实例 INACTIVE 且独立期限保留，仅实际胜出的停顿登记移速修正。不再把竞争下沉为中性移速贡献。

**麻痹的两个身份及显式程序（D/N/I）**：镜像 `common_palsy_immune` 显式列出 PALSY 与 PALSYING；`enemy_stmkgt_t[reborn_bomb]` 只含后者，`enemy_tjgly_dive` 对前后二者同时列出普通 Immune 和 Anti。不能把它们合并为一个解释为「禁止/删除一切麻痹现象」的开关。Case25 §12 已确认标准神经爆发在 PALSY Immune 条件下跳过加层但仍结算伤害；已存在层不因该条件执行重置或清除，既有独立抵抗落层时钟亦没有免疫门槛。

### 敌方普通释放与两秒触发（2026-12-12 更正）

**同版原生静态核对（N）**。此前把 `Enemy.OnTriggerPalsy` 的震颤条件扩展到了释放判定。对普通 `Enemy` 的 `AbilityStandard`，**仅有 PALSYING Immune／Anti 仍会因有效 PALSY 被拒绝释放**。在[释放前通知](../evidence/b6-ritualist-20261211/native.json#L18274)之后，`OnSpellStart` 调用 [Enemy.CanDoAbilitySpellOn #78797](../evidence/palsy-release-20261212/native.json#L91)。能力未豁免且属于 `ATTACK_OR_COMBAT` 时，该处读有效 PALSY（39），为真就写入 `FinishReason.PALSY`（4）并返回 false，跳过 `ExecuteSpell`。即使麻痹刚在释放前生效，也会参与这次检查。施法仍进行且主人有效时，拒绝分支经 [FinishIfNot 和 OnCastEnd](../evidence/palsy-release-20261212/README.md) 派发结束事件。

**标准模板（D）**。[结束事件](../evidence/b5-primal-caster-20261211/tables.json#L9497)按原因 PALSY 强制触发麻痹层。另一路由 [ON_ABILITY_START](../evidence/b5-primal-caster-20261211/tables.json#L9471) 检查 PALSY 未免疫、能力家族和豁免，安装[一次性两秒触发项](../evidence/b5-primal-caster-20261211/tables.json#L9161)，到期[按宿主查找麻痹层](../evidence/b5-primal-caster-20261211/tables.json#L9819)。两路共用带重入保护的 [ON_BUFF_TRIGGER](../evidence/b5-primal-caster-20261211/tables.json#L9392)，先尝试创建独立的 0.5 秒震颤，允许安装失败，再结算保层或扣一层，最后执行 `TriggerPalsy`。已安装的延迟项到期和强制触发节点均未见再次显式检查 PALSY Immune。PALSY Immune／Anti 也不自动停用或结束已有独立震颤。

**震颤中断（N）**。[Enemy.OnTriggerPalsy #78796](../evidence/b5-primal-caster-20261211/native.json#L12919) 读有效 PALSYING（40）。无有效震颤时直接返回，有效时才可能结束正在进行的战斗能力并请求震颤状态。因此两秒触发本身只有靠有效震颤才能中断行动，释放检查已作出的拒绝则不会因震颤失败而撤销。[震颤状态的普通分支](../evidence/palsy-release-20261212/native.json#L304)在震颤失效后允许切出，未见另加独立恢复期的依据。

**长前摇反例（I，未实机）**。假设仅震颤免疫、无保层、无其他层数变化或中断，合格释放晚于两秒。起始一层时到期扣尽，随后可通过麻痹检查。起始两层时到期尚余一层有效麻痹，行动继续到释放时仍会被拒绝，并经结束事件再次触发麻痹。故 [Case 89](89-primal-caster-paralysis-and-damage-bases.md) 所述互斥只适用于两秒触发已中断该行动的情形。未核实同帧顺序、并行动作、后置免疫的全部时序及特化能力。

以上为标准模板及已核普通原生分支的静态结论，未运行客户端、未确认热更新。不会把原生具体配置的额外回调强制推广到所有同类 Effect／复合实例，也不将逐 flag 语义机械地扩张为每个 Definition 的全件免疫。

## 10. 麻痹震颤有效边沿

2026-12-08 补核（D，固定镜像原表）。Miss.Christine 的天赋附着程序 `christ_t_1[damage]`（`gamedata/battle/buff_template_data.json`）在 `ON_ABNORMAL_FLAG_DIRTY` 读取宿主的 PALSYING，将当前值记录在 `isPalsyingCur`，仅当前为 1 且 `isPalsyingBef` 为 0 时结算 ELEMENT / NORMAL / NONE 伤害，最后将当前值写回旧值。因此订阅的是有效震颤的上升沿，并非 PALSY 层数消费、行动中断事件或每份震颤实例。重叠有效实例不形成新的边沿；免疫导致的抑制及重新生效按有效旗标理解。无需为该问题追查客户端反编译。

项目在标准 [PALSYING 实现](../../../packages/battle/src/core/effects/abnormal/paralysis.ts) 发布宿主级同步 Hook，伤害及天赋附着仍归具体内容。此处不扩大原生独立延迟程序的已支持范围。

[Miss.Christine T1 实际角色绑定与模板事件补证](../evidence/arrival-fields-20261208/README.md#misschristine-麻痹震颤附着补证)：绑定的天赋子项及 ON_ABNORMAL_FLAG_DIRTY 与上述震颤有效边沿一致。

**2026-12-09 反隐免疫补核。** [Case 33](33-targeting-and-targetable-pipeline.md) 补齐深巡 SPT-X 和技术侦察兵的实际 INVISIBLE 免疫登记及迷彩查询、传统敌人阻挡切换；该免疫并非移除异常、也不等于普通 Blockable 全局破隐。

## 11. 异常身份补核（2026-12-09）

[异常身份审计证据](../evidence/core-abnormal-audit-20261209/README.md) 的当前 metadata 直接确认旧 AbnormalFlag 0–45 均保持原值（E_NUM=46），异常组合新增 NIGHTMARE=3（E_NUM=4）；早期证据仅有 SLEEPING、SHELTERING、ISOLATE 三项。固定镜像的 `nightmare` 组合字段写作 E_NUM，但 `morphs_s_2[nightmare]` 显式查询 NIGHTMARE 组合免疫；此字段与当前常量不一致，不直接采用镜像名称，实际 Holder 未补核。组合独立身份不能因共享控制效果而与普通 flag 或 SLEEPING 合并。

**持续不死的普通配置证人（D）。** 实际普通幽灵鲨 `skchr_ghost_2` 的 `ghost_s_2`（PathID −4966655046772306389，`_buffs[0]`）携带 UNDEADABLE(6) 和攻击属性，empty 模板，非归零时消费的一次性效果。技能另有独立 stun 配置。持续不死应与 [Case11](11-damage-apply-and-hp-application.md) 已确认的归零前干预、单次非致命及最终 HP／负生命下限区别开；这里不重做 setter 反编译，也不把它泛化为无法死亡、无法手撤或伤害免疫。

**普通 Immune 与 Anti 的实际身份（D/I）。** 固定镜像 `9a712102` 的 `enemy_tjgly_dive`（§9 已归档）同时对 DISARMED、DOZE 等配置 Immune 与 Anti；`cosgia_t_1` 另有单独 DISARMED Immune。`ubodst_light_creator` 和 `ubtower[fire]` 都创建同时含 INVISIBLE Immune 和 Anti 的 `ubodst_light`。后一特殊配置证实反隐可能同时采用生效抑制与整份 Buff 反制，不能把所有反隐都写成净化。按 §3 原生规则，Anti(INVISIBLE) 匹配 raw INVISIBLE 而非 CAMOUFLAGE；后者受 INVISIBLE Immune 的选择限制抑制是 [Case33](33-targeting-and-targetable-pipeline.md) 中确认的另一路径。普通 DISARMED Anti 不因 FORCE_DISARMED 有相近行为便匹配后者。另有 INVINCIBLE、ALLY_TARGET_FREE、TARGET_FREE、MOTION_TARGET_FREE 的单独普通 Immune 配置；它们只影响对应 raw 异常，不自动消除共享部分结果的其他普通或组合旗标。例如普通 INVINCIBLE 免疫不等于 SLEEPING 组合免疫。以上为明确模板配置与既有静态算法的应用推断，未单独验证本次选中模板的实际内容安装、活跃 XLua 或实机。

## 12. 地缚与浮空的有效旗标存在期（2026-12-10）

[当前 P1-G 原生证据](../evidence/p1g-groundbound-20261210/README.md) 补足 [Case15](15-locomotion-native-semantics.md) 已有的层竞争规则。GROUND_BOUND(45) 与 LEVITATE(25) 分别查询普通 Immune，并非对方的 Anti；实际竞争按宿主最近开始的**有效旗标连续存在期**，而不是最近 Buff 的安装时间。普通 Immune 使相应 raw flag 贡献失效却不结束实例；dirty 更新清零原存在期序号，撤销最后一份普通免疫时尚存的 raw 来源恢复有效、分配新序号。多份同旗标有效重叠仍共享原存在期，未出现 false 边沿便不重排。Anti 拒装／结束匹配 raw 实例仍按 §3 独立处理。

实际获胜旗标决定层及各自状态边沿，未获胜但仍有效的 LEVITATE 还参与普通 `canMove`；LevitateState 附带的 BLOCK_FREE、UNBALANCE_IMMUNE、DISARMED 在该状态退出时撤销，不能把这三枚普通旗标、LEVITATE 和 GROUND_BOUND 合成具有共同 Immune 的单一枚举。选择／应用路径的独立过滤、FORCE_LEVITATE 的特例及具体地缚模板未补查；以上限定已核普通原生分支，未实机验证。

**实例启用条件**：既有 Buff `_UpdateIsEnabledIfNotFinished` #66249 的普通分支对 `isLevitatable` 检查 isActuallyLevitate（0x1806dcbbc–cc00），对 `isGroundBoundable` 检查 isActuallyGroundBound（0x1806dcc02–cc46），见[已有原生方法记录](../evidence/elemental-zero-duration-20261105/buff/native.json)。两者不能由 raw flag 或单独 AIR／GROUND 推导；项目 `suppressWhile` 在有效竞争边沿同步按实际获胜控制判断，不变更原实例期限。
