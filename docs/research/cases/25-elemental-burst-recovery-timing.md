# 元素损伤、标准爆发与恢复

2026-11-14 补齐五型全局配置、实际来源、EP免疫／屏障、自然回复及恢复修改入口，见[本轮证据](../evidence/resource-mechanisms-20261114/recovery-elemental/README.md)。全领域覆盖见[案例37](37-resource-mechanism-coverage.md)。以下首次推进与零参数的原体继续适用，新增内容集中在第6–9节。

研究日期：2026-11-02。2026-11-05 补核零时长参数进入 Buff 的启动、结束与子效果路径，项目基线 `2f8612d`。核对范围为官方 Windows IL2CPP 客户端普通 native 分支，没有运行完整游戏或核实活跃 XLua；不据此决定 Core 的调度或接口设计。

## 1. 问题与结论

**原生普通恢复入口没有“爆发创建当逻辑 Tick 一律不推进”的规则。** 爆发同步建立恢复状态；此后每次到达宿主的 `EPController.OnTick(deltaTime)`，都会按本次时间步长与当前恢复速度增加恢复进度，再判断是否结束。首次推进取决于爆发触发与该宿主更新的先后，不能统一推迟到下一 Tick。

| 问题 | 结论及证据边界 |
| --- | --- |
| 爆发是否只登记、等下一次更新才给予效果 | 否。EP 归零后同步进入 `OnElementBreak`，先创建爆发 Buff，再启动恢复。 |
| 是否保存创建 Tick 或上次恢复 Tick，以跳过创建当次更新 | 已展开的普通触发、启动与推进分支中没有这类字段或判断。控制器保存恢复总量与已恢复进度。 |
| 一次恢复调用如何处理预算 | 先执行 `elapsed += deltaTime × 当前恢复速度`，再与总预算比较；本次达到预算就结束，不额外等待一次更新。 |
| 能否断言所有爆发都在触发当帧推进 | 不能。若触发先于该宿主尚未执行的恢复调用，且后续仍到达该调用，当次即可推进；若触发在它之后，则等下一次调用。这是调用链的条件性推断，不是实机逐帧观测。 |
| 冷却期间真实 EP 是否一直为零 | 否。启动时先清零；未到期的恢复调用按当前最大 EP 与恢复比例写回全部 EP，到期时写满并解除恢复状态。 |
| 零时长是否跳过所有爆发效果 | 不能这样归纳。有限零寿命 Buff 仍运行开始、结束动作，但跳过自身普通启用和 Tick；开始动作创建的子 Buff 按各自时长与派生关系处理。见下文零参数补查。 |

“持续 N Tick”这一离散计时直觉不能证明原生统一跳过创建 Tick。项目若采用固定的首 Tick 政策，须作为独立工程选择明确评估。

## 2. 资料与取证范围

### 元素损伤与元素伤害的术语边界

2026-11-04 对照公开游戏文本数据镜像：纯烬艾雅法拉的回复描述使用 `<$ba.dt.element>Elemental Injury</>`，对应元素损伤与 EP；逻各斯模组在坏死爆发期间追加的 `Elemental Damage` 对应元素 HP 伤害。来源为 [纯烬艾雅法拉 Reference Data](https://closure.wiki/operators/eyjafjalla-the-hvit-aska)和 [逻各斯 Reference Data](https://closure.wiki/operators/logos)中的游戏表文本，网站属于社区镜像，不标为官方文档，也不据此推导 native 调用顺序。

这两个概念在项目命名中必须区分。EP 损伤的英文语义是 Elemental Injury；HP 的 ELEMENTAL 是 DamageType。旧标识中的 ELEMENT_DAMAGE 不能作为二者同义的依据。

### 恢复时序资料

2026-11-02 查阅 PRTS：

- [元素·元素损伤爆发](https://prts.wiki/index.php?title=元素&oldid=447011)：该版条目参考客户端 2.7.91，说明 EP 归零、立即给予效果、进入冷却及结束后恢复全部 EP；没有说明首次恢复调用或统一跳过创建帧。
- [元素·攻击附带的元素损伤](https://prts.wiki/index.php?title=元素&oldid=447011#攻击附带的元素损伤)：区分通常随攻击伤害之后施加，以及部分 Buff 路径先施加的情况，章节仍标注待补充；不能由此推定恢复更新的全局位置。
- [数值范围·基本属性](https://prts.wiki/index.php?title=数值范围&oldid=444062)：`EP_BREAK_RECOVER_SPEED` 为属性 35，默认值 1、默认下限 0，影响爆发恢复速度；没有首帧说明。

PRTS 是社区资料。其信息不足以闭合时序问题，因此继续调查客户端。网页定位、查阅日期与未回答范围保存在 [prts-sources.json](../evidence/elemental-timing-20261102/prts-sources.json)。

本轮客户端指纹为 DLL `cf7956bf…cf76ff`、metadata `e58fb854…f9caa5`，metadata v29；完整指纹、工具身份及复跑命令见[批次 README](../evidence/elemental-timing-20261102/README.md)。下列方法编号和地址只适用于该输入，不沿用旧版元素证据的编号。

## 3. 原生证据

### N：EP 归零后同步触发并启动恢复

[schedule-native.json](../evidence/elemental-timing-20261102/schedule-native.json) 中，`Entity.SetEpInternal` 67630（`0x18072e010`）写入本型 EP；相关耗尽分支在 `0x18072e2f2` 同步调用 `EPController.OnElementBreak` 67763。普通 Modifier 入口经 `DoApplyModifier`／`_DoApplyEPModifierInternal` 到达 EP 写入，触发并非一个统一延迟到下帧的队列任务。

[ep-native.json](../evidence/elemental-timing-20261102/ep-native.json) 展开 `OnElementBreak`（`0x18074e080`）及其全部相关 native 方法：`0x18074e2b7` 调用 `_CreateBrokenBuff` 67761，随后 `0x18074e2c5` 调用 `_StartEPRecovery` 67762。这支持“爆发业务立即开始，恢复状态随后建立”的普通调用顺序。

`_StartEPRecovery`（`0x18074ef70`）依次：

1. `0x18074efef` 将本次时长转换后的 FP 写入 `m_epRecoverTotal`（实例 `+0x30`）。
2. `0x18074effd` 将 FP(0) 写入 `m_epRecoverElapsed`（`+0x38`）。
3. `0x18074f006` 设置 `m_isInBreakRecovery`，随后 `0x18074f02d` 调用 `SetAllEpInternal(0, true)`。
4. 总预算非正的分支同步写满全部 EP 并解除恢复状态，不要求等待下一次 `OnTick`。

完整控制器字段与方法签名见 [ep-controller.json](../evidence/elemental-timing-20261102/ep-controller.json)。实例字段没有记录创建 Tick 或最近推进 Tick；所列 `__Hotfix...` 字段属于静态热更槽，不能当作实例时钟。

### N：每次调用先推进，再判断结束

`EPController.OnTick` 67758（`0x18074e490`）在恢复已启用且总预算为正时，按以下顺序执行：

- `0x18074e587`：读取宿主当前 `epBreakRecoverSpeed`。
- `0x18074e5ad`：计算本次 `deltaTime × speed`。
- `0x18074e5bb`／`0x18074e5ca`：与已有进度相加并写回 `m_epRecoverElapsed`。
- `0x18074e5ce`：以更新后的进度比较总预算。

这条普通分支没有按创建帧或最近推进时点跳过本次调用。其核心关系为：

```text
elapsed' = elapsed + deltaTime × currentRecoverySpeed

elapsed' < total:
    allEP = currentMaxEP × elapsed' / total

elapsed' >= total:
    allEP = currentMaxEP
    清除恢复预算与进度
    解除恢复状态
```

未到期分支在 `0x18074e61a` 除以总预算、`0x18074e628` 乘最大 EP、`0x18074e639` 写入全部 EP；到期分支在 `0x18074e673` 写满，随后清计时字段并解除恢复。速度为零时正预算不再增加，后续调用重新读取速度。

最大 EP 的调用身份已独立闭合：[maxep-helper.json](../evidence/elemental-timing-20261102/maxep-helper.json) 中 `0x180005610` 按传入 slot 派发虚调用，调用者传 `0x50` 即 slot 80；当前 metadata 的 `Entity.get_maxEp` 为方法 67451、slot 80。对应 vtable 项为对象 class 的 `0x140 + 80 × 16 = 0x640`，与启动非正预算分支的直接虚调用位置一致。上述比例写回不是仅凭 helper 地址猜测字段含义。

### N／I：首次推进由宿主调用顺序决定

[schedule-native.json](../evidence/elemental-timing-20261102/schedule-native.json) 保存当前版本的全局更新、逐对象派发、宿主更新和 EP Modifier 短链。`ObjectManager.OnFixedUpdate` 72254（`0x180913830`）逐对象经虚 slot 27 派发普通 `OnTick`。

当前版本的派生调用链也已重新核对：`Character.OnTick` 77329 在 `0x180aa45f3`、`Enemy.OnTick` 77845 在 `0x180ac0a3b` 调用 `Unit.OnTick` 79025，后者在 `0x180b1a69b` 调用 `Entity.OnTick` 67697。它们的 metadata slot 均为 27，结论不依赖旧版派生链或仅凭虚表位移命名。

`Entity.OnTick` 67697（`0x18072c290`）内部已核对的顺序为：

```text
自身状态机推进
→ BuffContainer.Tick
→ 普通 EP 自然恢复
→ SP 更新
→ EPController.OnTick
```

对应调用位置依次为 `0x18072c348`、`0x18072c369`、`0x18072c3b4`、`0x18072c3cf` 和 `0x18072c3ea`。元素恢复随宿主推进，不是所有对象完成业务之后再统一执行的一轮独立全场恢复。

由同步触发与上述更新方式可推导：

- 某次爆发若已在宿主本次 `EPController.OnTick` 之前触发，且后续仍执行到恢复调用，该调用直接使用刚建立的恢复状态，首个 `deltaTime × speed` 可以发生在同一逻辑 Tick。
- 若爆发在宿主本次恢复调用之后才触发，则首次推进留到下一次宿主恢复调用。

这里的“之前／之后”是该宿主的实际调用顺序，不是渲染帧编号，也没有证明每个内容实例都走同一种相位。条件性结论不依赖 ArkBattle 的现有阶段或人工跳 Tick 测试。

### N／I：零时长参数进入 Buff 后仍可执行开始动作

2026-11-05 复核的 DLL／metadata 指纹与上述批次相同。新指令、字段、当前本机模板及独立来源的固定 BuffDB 镜像摘录见[零参数取证批次](../evidence/elemental-zero-duration-20261105/README.md)。以下是给定零参数时的静态路径，不表示已发现正式的零秒标准爆发配置。

控制器从 `EPBreakBuffData.elementBreakDuration` 或 `enemyElementBreakDuration` 选择时长；同一值先用于 `_CreateBrokenBuff` 的黑板参数，再传给 `_StartEPRecovery`。恢复速度只在后续推进时读取，不参与将初始预算计算成零。

对于已初始化宿主、允许安装且开始程序不重写自身寿命的普通路径：

```text
LIMITED + duration = 0
→ Buff.Reset 保留零寿命
→ OnStart 执行 event0，再设置 started
→ NewBuff 检查到 started 且 lifeTime 为零
→ 同步结束并移除该 Buff，执行结束程序
→ 跳过该 Buff 自身的普通启用与 Tick
```

直接证据保存在 [Buff 指令与结论](../evidence/elemental-zero-duration-20261105/buff/findings.json)：

- `Reset` 66092 在 `0x1806d647d–0x1806d6530` 读取寿命；类型转换 helper `0x184741640` 对 LIMITED 保留输入值，不把配置中的 LifeType 枚举改成 IMMEDIATELY。
- `OnStart` 66123 在 `0x1806d5035` 运行 event0，再于 `0x1806d503c` 设置 started。`get_isFinished` 66080 判断显式结束，或 started 且 `MathUtil.IsZero(m_lifeTime)`。
- `NewBuff` 66301 先在 `0x1806b6fe5` 调用 OnStart，再于 `0x1806b705f` 检查结束，零寿命分支于 `0x1806b707e` 进入结束移除；普通启用入口在其后的 `0x1806b70ac`。
- 该根 Buff 的属性／异常登记及 OnEnable 动作不执行，也没有对应的 OnDisable 转移；开始、结束动作仍可执行。动作自身的目标资格和条件仍独立决定其业务结果，执行程序不等于伤害一定被接收。

开始动作创建子 Buff 时，`CreateBuff.Execute` 98388 先完整安装子 Buff（`0x1810bf8d9`），再登记派生关系（`0x1810bf911`）。因此：

- 有独立非零或无限寿命的子 Buff 可以执行自己的开始、启用程序，甚至先产生属性、异常或伤害输出。
- 已登记、配置随父结束的派生子 Buff 在父收尾时被标记结束；此前已经完成的业务不回滚。非派生子 Buff 不因这条父子关系自动结束。
- `firstTriggerInterval = 0` 只初始化计时器，不等于安装时执行一次周期动作。普通周期输出由后续 OnTick 触发；内容显式触发属于另一条路径。

### D／I：标准模板中的即时、独立与派生效果

当前本机 Holder 的开始动作与父子标记见[模板摘录](../evidence/elemental-zero-duration-20261105/templates/selected-templates.json)；LifeType、持续时间键和数值另来自[固定提取镜像](../evidence/elemental-zero-duration-20261105/templates/buffdb-mirror.json)，两种来源分开登记。

| 选定模板路径 | 可区分零参数后果的事实 |
| --- | --- |
| 神经 → Character | 开始动作安装非派生 stun，再发起真实伤害；执行子 Buff 本来就是 IMMEDIATELY，stun 自己读取 `stun=10`，不读取根的 `ep_break_duration`。零恢复预算不能直接推出眩晕也是零秒。 |
| 神经 → Enemy | 开始动作创建独立麻痹层，再发起元素 HP 伤害；麻痹有自己的无限寿命与消费机制。 |
| 侵蚀 → Character | 开始动作先安装非派生无限期减防，再发起物理伤害；清理零寿命父 Buff 不自动撤销该永久减防。 |
| 侵蚀 → Enemy | 执行 Buff 自身无限期、非派生，开始时发起元素 HP 伤害，并提供自己的减防属性。 |
| 灼燃 | 即时伤害位于开始动作；减抗属于派生效果。子 Buff 完整安装早于父子关系登记，因此可能先以减抗后的属性结算即时伤害，再随零寿命父清理。 |
| 凋亡 | 开始时创建 SP、攻击力修正和周期伤害子项；数值型周期输出位于 event2。子项可能短暂启用，但零父立即清理不为周期动作补发一次；Enemy 攻击力恢复另有 `duration=15` 参数。 |

这些模板的派生项明确声明随父结束；所选 19 个模板没有 event70／79 监听。上表是在选定模板与固定镜像配置下，结合普通引擎指令推导的结果，没有运行零时长实机实验，也未穷尽各动作内部的所有条件。

恢复控制器的零预算收尾不是统一的子 Buff 析构入口。`set_isInBreakRecovery(false)` 发出结束前／后事件（79／70）、移除自身属性修饰并清空追踪列表，没有按该列表逐个 MarkFinish。列表另用于同步缩短 Buff 剩余时间；具体 Buff 仍按自身寿命、派生关系或内容事件结束。见[控制器收尾证据](../evidence/elemental-zero-duration-20261105/controller/controller-findings.json)。

## 4. 未决项

- 未运行完整客户端或做实机逐帧观测；静态分支的条件性结论不代表具体战斗中的每次爆发都在触发当 Tick 推进。
- 方法存在 XLua 分派入口，未核实当前运行环境的热更 delegate，结论限定无对应覆盖的普通 native 分支。
- 五型标准配置、恢复变速／缩时及实际正例见第6–9节；特化分支与活跃XLua仍按具体证据限定，不宣称任意内容组合已经运行验证。
- 零参数补查已展开 Buff 安装、开始、启用、结束和派生创建链；没有穷尽动作执行器的全部节点或活跃 XLua 覆盖，不能把开始程序可执行概括成所有业务效果必然成功。
- 当前五型全局配置到根／子模板选择已补齐，见第6节；五型时长均正，仍未找到0秒正式标准配置。旧零参数批次使用单独版本的提取镜像，不能与本轮全局表混成同一发布。
- 未以固定 30 Hz 数值模拟证明客户端 FP 舍入、持续输出次数与项目逐 Tick 结果完全等价。

## 5. 项目对应

EP 存储、标准爆发、子效果生命周期与恢复时钟的当前组织见 [Elemental](../../architecture/elemental.md)；通用计算／接收契约见 [Resource](../../architecture/resource.md)。原生宿主调用位置不决定项目必须复制 coroutine、帧内相位或零时长的清理布局。

## 6. 五型配置、接收者分流及实际来源

当前 `ElementType` 为 NONE=0、SANITY=1、WATER=2、FIRE=3、DARK=4、ANGER=5、E_NUM=6。五型分别对应神经、侵蚀、灼燃、凋亡、狂躁；不是四型枚举外一个无用途预留。固定 `ep_breakbuff_table.json` 的五项、各自角色／其他时长和根效果key已完整归档到[static-inputs.json](../evidence/resource-mechanisms-20261114/recovery-elemental/static-inputs.json)。根／子动作见[templates.json](../evidence/resource-mechanisms-20261114/recovery-elemental/templates.json)。

`EPController._GetEpBreakDuration` #67764／`OnElementBreak` #67763 的分流为：宿主可转换为 Character，且 side=ALLY，才取 elementBreakDuration；其余取 enemyElementBreakDuration。根模板先判断 IsCharacterOrTokenOrTrap，再判断ALLY，选择子程序。两套政策不等同于我方／敌方二分，也不要求Core保存Character类结构。

实际狂躁来源为 `enemy_8018_etouch`：`act3break_04` 等关卡真实SPAWN其等级对象；攻击组件 `_elementDamageType=5`，EnemyDB 的 Attack／Reborn `ep_damage_ratio=.5/.6` 经 `AbstractBasicAttack.DoSetData` #92296 覆盖Prefab默认0，进入附加损伤节点。关卡、Prefab、参数消费完整链见[level-examples.json](../evidence/resource-mechanisms-20261114/recovery-elemental/level-examples.json)、[content.json](../evidence/resource-mechanisms-20261114/recovery-elemental/content.json)、[attack-ep-source.json](../evidence/resource-mechanisms-20261114/recovery-elemental/attack-ep-source.json)。不能用Prefab默认比率0否定实际输出，也不能把狂躁视作已获准排除内容。

神经独立眩晕／麻痹、侵蚀独立减防、灼燃派生减抗、凋亡周期与衰减、狂躁程序各有配置，不仅是换一个持续时间。恢复控制器、根Buff和独立子效果分别保存时间；“结束恢复”不等于所有独立子效果自动结束。零参数行为仍按第3节的实际安装／派生语义解释。

## 7. 公式、上限、接收与特殊输出

`BattleFormula.CalculateElementDamage` #65902–65904 支持当前ATK／显式输入，读取目标EP损伤抗性；基础式是 `max(base×MIN_ATK_FACTOR, base×max(0,1−max(0,r)×.01))`。本轮独立核对静态初始化常量约.05，见[formula-operations.json](../evidence/resource-mechanisms-20261114/recovery-elemental/formula-operations.json)、[metadata-details.json](../evidence/resource-mechanisms-20261114/recovery-elemental/metadata-details.json)。`EP_RESISTANCE=32`、元素HP伤害抗性 `EP_DAMAGE_RESISTANCE=31` 分别限0..100；5%是公式保底，不是95属性上限。

`Enemy.get_maxEp` #77644 返回当前基础属性28，加 `ENEMY_EXTRA_EP[levelType]`。当前数组长度3，前两项0、index2为1000；通常领袖基础1000得到2000，但不能对任意基础覆盖都固定返回2000。完整getter／常量见[maximum-ep.json](../evidence/resource-mechanisms-20261114/recovery-elemental/maximum-ep.json)、[constants.json](../evidence/resource-mechanisms-20261114/recovery-elemental/constants.json)。

EP不只有ATK附带：固定量、按HP伤害量、AOE及是否经过公式各有输入。酒神S2实际 `phatm2_s_2[damage]` 使用固定损伤节点；不能仅按“固定”推定是否忽略抗性，按节点参数及完整体判断。通用Modifier前置、EP专属接收及成功后置见[案例27](27-attack-additions-and-damage-events.md)，本轮[core-operations.json](../evidence/resource-mechanisms-20261114/recovery-elemental/core-operations.json)保留相关输入与体。

| 接收机制 | 实际使用与消费者 |
| --- | --- |
| EPFreeAll | `act35side_01` 的 `enemy_10009_sggem` 实际Buff带异常21；get_isEPFreeAll／OnTakeEPDamage在非force路径取消，仍继续其专属通知 |
| EP接收量护盾 | 纯烬艾雅法拉S2实际 `agoat2_s_2` 在event6检查IsElementDamage后执行BlockElementDamage，消耗来源的独立池；不是ES或HP次数盾 |
| 环境EP | 与HP环境标记独立；齐尔查克实际条件光环分别检查两个flag并取消，见[案例38](38-damage-classification-and-permissions.md) |
| EP归零前 | SetEpInternal在输入≤0时先通知event46再限幅写入；当前Holder唯一消费者为 `trap_creep_sanity_break[log]` 的日志程序，不把void通知推成可取消免死协议 |

`force`在不同入口不是同一个万能权限。`OnTakeEPDamage` #67711 的force=true跳过EPFreeAll与IsUnhurtableWithModifier两项取消，仍派发专属接收；但`DoApplyModifier` #67683提交EP前无条件检查EPFreeAll，命中仍不写入，没有相应force例外。`SetEpInternal` #67630的force则允许在alive检查失败后继续Clamp／写入；它不重复上述Modifier准入。已闭合内部调用为恢复启动`SetAllEpInternal(0,true)`。因此不能从“强制接收”推出“无视所有提交限制”，也不能把两个同名参数合成统一政策。原体在本批core-operations／burst-controller及[生命native](../evidence/resource-mechanisms-20261114/life/native.json)。

实际调用参数也已追到：ApplyElementDamage／ApplyFixedElementDamage传force=false；ApplyElementHeal把自身`m_ignoreHealFree`传作ApplyModifier的force，固定EP回复及按MaxHP回复节点也有对应字段。其序列化名字不能证明能绕过后续EPFreeAll提交检查。skip是shared flag0x80，改变事件分支，也不自动绕过该提交检查。

`OnElementBreak` #67763在`0x18074e141..154`检查`m_isInBreakRecovery`；已经恢复时直接返回。强制直接写零不会因此在已恢复状态下再建第二轮或重置控制器。本批未找到普通实际Content要求并存多轮爆发；开始程序／BeforeStart早于恢复状态建立的静态重入窗口仍保留，不把未找到实例写成原生绝不可能重入，也不据该假设推翻当时项目已有单Burst选择。2026-12-04 镜匠的具体同步重入反例已闭合，见第13节。

2026-11-22 补核红丝绒 AD-8、AD-EX-8 实际出场的“酒神”。三种模式的 `GlobalAuraAbility` 分别装配 `enemy_dirctr_t[aura]`、`[aura2]`、`[aura3]`。它们在神经爆发的 `ON_BEFORE_EP_BREAK_START` 发射后续造成法术伤害与神经损伤的弹道。节点将 `_dealHitTargetAfterCreate` 设为 false，原生在登记完弹道程序后直接返回成功。另一个 true 的 `_forceDealHitTarget` 参数只有立即命中分支才会使用。两个实际弹道的延迟参数均为 2 秒。 [配置、资源与指令](../evidence/resource-observers-20261122/README.md#爆发前置实际发射的是延迟弹道)

## 8. 自然EP回复的实际非零配置

完整安装输入扫描覆盖1180包／33411个相关MonoBehaviour，0失败，见[rare-inputs.json](../evidence/resource-mechanisms-20261114/recovery-elemental/rare-inputs.json)。扫描包含数字属性29、字符串属性名和内联节点；只看attributeModifiers数组会漏掉模板程序更新的真实属性。

余 `char_2026_yu` 第二天赋的 ToggleablePassiveBuffAbility（7714492335250386474）安装 `yu_t_2[heal]`，ProfessionCntToggleChecker（-4131437825277186518）从黑板读取人数阈值 `cnt`。角色表的 `ep_heal_ratio` 为 0.015，潜能提升后为 0.02。首个有效 Tick 采样受益者当前最大生命 × 比例，写入黑板并更新 EP 自然回复速度。天赋黑板 `interval=1` 覆盖模板默认的 0.2 秒，后续每秒重采。S3 通过光环为其他干员安装同一程序。见[实际天赋与模板](../evidence/resource-mechanisms-20261114/recovery-elemental/ep-regeneration-content.json)及 [Case 78 周期补核](78-yu-firewall-and-teleport.md#阻挡与元素来源)。

属性29生效后，Entity的普通timer每到期给各型EP加1，走SetEpInternal，不构造ElementHeal。OnAttributeDirty先以dt=0接续旧timer，再按新速率重设间隔或使timer无效。与自然HP相同，原生按每资源单位脉冲；项目已选择逐Tick小数回复，本轮不改回脉冲或三帧刷新。

`ElementHealViaMaxHpRatio`虽有完整native体，本次1180包／9054Holder未找到引用；这不能证明废弃，更不能否定上述余的自然EP回复。该节点与自然回复的属性路径不是一回事。

## 9. 恢复变速与直接缩时有不同语义

酒神S3的Talent2（-263653456522888950）实际安装 `phatm2_t_2[s3]`，黑板增量.5；模板按神经恢复状态增加 `EP_BREAK_RECOVER_SPEED`，条件结束撤销。控制器每次读取当前速度。没有由此证明所有独立子Buff也按同一速度推进。

本批[完整 Holder 属性筛选](../evidence/resource-mechanisms-20261114/recovery-elemental/holder-usage.json)仅得到该模板两项和 `sandbox_v3_epbreak_recover_speedup` 一项；后者属于已排除的生息演算。当前支持范围的实际变速正例限定神经恢复，独立眩晕／麻痹已有相应生命周期依据；不能把未发现的全型变速组合当作已确认的 Core 缺口。这是所列静态输入范围的结论，不宣称全部热更新或未来内容均已穷尽。

珊比天赋2（-3045388504718096767）实际装 `thumpy[t_2]`，物理伤害来源后置event21在目标处于WATER恢复时调用ReduceEpBreakCooldownDuration，潜能配置1.2秒。它的完整操作顺序是：

1. 对仍有效的本次追踪爆发Buff调用SubtractRemainingTime，移除失效引用。
2. `total=max(0,total−delta)`；elapsed不变。
3. `_RefreshEpRecoverAfterCooldownReduced`当场重写全部EP比例；新total≤0或elapsed达到新total则当场写满并结束恢复。

说明用例：total10、elapsed4，减2后EP由40%即时变为4/8=50%；不是只改未来速度或只缩倒计时。实际绑定及方法#67759/60见[content.json](../evidence/resource-mechanisms-20261114/recovery-elemental/content.json)、[core-operations.json](../evidence/resource-mechanisms-20261114/recovery-elemental/core-operations.json)。即时 EP 重算与剩余恢复时长必须分别记录；项目对应操作见 [Elemental](../../architecture/elemental.md)。

## 10. 狂躁的两套程序与能力计数

2026-11-16 按同一客户端指纹补核，见[证据与复跑](../evidence/anger-20261116/README.md)。全局表两种时长均为15秒；根 `ep_break_anger` 按第6节的接收者条件分流，不按阵营单独推断。

| 程序 | 开始与周期输出 | 输出分类 |
| --- | --- | --- |
| `ep_break_anger_char` | 开始即加50攻速；没有即时HP伤害。每1秒输出当前 `value`，初始100；合格能力本轮首次施放使其加50，默认序列最高600。 | 无来源、无途径真实HP伤害，NORMAL、非环境、非skip，`ignoreForSp=false`。 |
| `ep_break_anger_enemy` | 开始即加20攻速、累积值清零；没有即时HP伤害。每1秒先累积加130，再输出 `(160+累积值)×本次Buff周期`；默认首跳290，后续420、550……，没有硬编码2110上限。 | 无来源、无途径元素HP伤害，BUFF、非环境、非skip，`ignoreForSp=true`。 |

参数及完整程序在 [content.json](../evidence/anger-20261116/content.json)：两套BuffDB和攻速子项均无额外异常标志，攻速是 ADDITION。角色程序的增量节点只在旧值低于 `value_max` 时执行；当前固定参数100／50／600恰好到达600，不能把该节点误写成任意黑板配置下都执行最终截断。

### 能力计数发生在作用之前

[native.json](../evidence/anger-20261116/native.json) 重新展开相关普通分支：

- `AbilityStandard.OnCastStart` #64121 在 `0x1805ff283` 通知宿主；经 Entity／BuffContainer 到 `Buff.OnAbilityStart` #66160，运行事件16 `ON_ABILITY_START`。
- `AbilityStandard.ExecuteSpell` #64119 在 `0x1805fd766` 通知事件18 `ON_ABILITY_SPELL_ON`，之后才在 `0x1805fd866` 调用 `DoCastOnTargets` 虚slot91。因此它不是成功命中或成功Apply后的计数。
- char事件18要求能力 family 属于 ATTACK_OR_SKILL、`ignorePalsyInterrupt=false`，且没有本程序派生的mark，才登记mark并增加周期伤害；事件16清除mark。多段施放可重复发事件18，但同轮已登记的mark阻止重复加量，下一次开始才清除；未到施放节点的中断不因开始而加量。
- `FilterByAbilityIgnorePalsyInterrupt` #101292 使用能力虚slot26。当前配置 `_unset=true, _skipUnitCheck=true`：只对能力的 `ignorePalsyInterrupt` 取反，不查询宿主是否可被麻痹或本次是否真被打断。基类与普通动画能力读取有效字段，另有固定返回true的派生getter；全资源字段正例及覆盖边界见第11节，不能只读Prefab字段判断资格。

角色周期的 HIT 许可由节点明确保留。[NoSourceDamage #99151](../evidence/resource-mechanisms-20261114/damage/flag-callers.json) 在 `0x18110408b..08f` 将 `_ignoreForSp` 写入 Modifier；其 modifierKey 仅登记自定义键，不自动禁止HIT。[Entity.OnTakeDamage #67709](../evidence/reception-stages-20261115/pipeline/native.json) 在 `0x18072bb2f..bb44` 检查取消与 `ignoreForSp` 后执行HIT回复，普通分支不附加来源非空、分类或该键过滤。实际能否回复仍服从技能自身的回复与阻回资格。

### 根、角色程序与攻速的寿命不同

BuffDB的根为 LIMITED／`ep_break_duration`。char程序也是相同参数的 LIMITED，但创建时明确**非派生**；它的攻速与mark才是自己的派生子项，随char程序结束撤销。enemy程序为 INFINITY，明确作为根的派生项并随根结束，其攻速再随enemy程序结束。正常15秒不能掩盖这一不对称：提前结束根不依据派生关系清掉char程序，而普通恢复控制器结束也不逐项MarkFinish（见第3节）。本批未做活跃XLua或实机取消实验，不把全部外部清理概括成只受这一条关系控制。

### 两侧的实际输入

Touch 的普通关卡SPAWN与非零攻击狂躁链见第6节。敌方承受狂躁也有真实内容：镜匠 `char_4169_caledo` 的角色表绑定 S1／S2；当前本机 S1 MeleeAttack（`-140292495467368530`）装 `caledo_s_1[damage]`，S2模式攻击（`-7093683942422699028`）装 `caledo_s_2[damage]`，两模板实际执行 ANGER ApplyElementDamage。固定技能表的对应比例分别为0.5／0.25；S2另实际安装接收转狂躁程序。完整组件、技能参数和模板均在本批content，证明不依赖“存在一个未绑定模板”。[PRTS元素](https://prts.wiki/index.php?title=元素&oldid=450215)与[镜匠](https://prts.wiki/w/Caleido)作为社区交叉说明，不替代上述配置与原体。

## 11. 狂躁计数的原生排除范围

2026-11-17 定向补核见[资格字段与枚举](../evidence/anger-exclusions-20261117/README.md)、[实际分类与空分支调用链](../evidence/anger-family-20261117/README.md)。以下区分内部分类、实际执行程序和技能整体结果。

### 分类的赋值入口和实际程序

[原始枚举与消费者](../evidence/anger-exclusions-20261117/policy-native.json)确认：`ATTACK_OR_SKILL=7` 接受 ATTACK、COMBAT、SKILL，排除 TALENT、GENERAL。Filter 读取本次事件中 Ability 自身的 Options，不按伤害来源追溯天赋。

| 实际程序 | 原生分类与执行 | 项目对应职责 |
| --- | --- | --- |
| 玫兰莎天赋 `melan_t_1` 常驻攻击加成 | Talent 与 PassiveBuffAbility 同对象；`BasicTalent.AssignData` 为内部 Ability 写入 TALENT。挂载时直接添加 Buff，不发施放通知。 | enter 安装属性 Effect；不属于 Action 释放或 Skill 激活。 |
| 浊心斯卡蒂的 `immune_to_encourage` 标记 | 根对象 `_commonAbilities[0]` 直接引用 PassiveBuffAbility；`Unit.InitCommonAbilities` 写入 GENERAL。挂载时直接添加 Buff。 | 安装标记 Effect；不属于一次技能施放。 |
| 刺玫天赋“土壤基肥改良” | AppearTalent 与 GloballUniqueBuffAbility 同对象；继承天赋装配的 TALENT，登场调用 CastDirectly，为所选友方施加受治疗提升。即使产生施放通知，也不属于狂躁接受的分类。 | enter 安装相应 Effect，不作为普通攻击或主动技能计数。 |

三个程序的根对象、同对象组件表、角色表候选和 Buff 参数见[绑定原件](../evidence/anger-family-20261117/content/bindings.json)。[赋值与挂载原体](../evidence/anger-family-20261117/native/README.md)确认：`Ability.DoSetData` 保存 Options，基类 `get_familyGroup` 直接读取其中的分类，不因父 caster 或 `_forceAsDmgOrHealAbility` 改写。前两项是被动挂载；刺玫已证登场调用 CastDirectly，但不据此断言其 Buff 更新过程发出标准 SpellOn。三者均不是实机狂躁计数观测。这些原生载体不要求项目增加同名分类，当前内容职责见 [Content](../../architecture/content.md)。

### “无视麻痹打断”的实际范围

[全字段扫描](../evidence/anger-exclusions-20261117/field-scan.json)覆盖1180包、10253候选组件，得到7970个false／55个true，0失败。55个true都在 Enemy Prefab，包括靳天师普通攻击、“Misery”治疗形态及拟态机械的部分技能，不能概括为只有被动或光环。这些 Enemy 默认使用按时间增长的狂躁程序，不能把55个组件视作55个角色计数例外。

`EmptyAbility`／`EmptyAnimatedAbility` 的 getter 固定返回 true，即使继承的 Prefab 字段为 false；资格不能只从字段扫描推导。它是能力自身的配置，与宿主是否具有麻痹免疫无关。

### 郁金香 S1：成功发动但不计数的空目标分支

角色／技能绑定与组件见[前批原件](../evidence/anger-exclusions-20261117/content.json)，完整分支见[本次调用链](../evidence/anger-family-20261117/empty/README.md)：

| 分支 | 技能发动 | 狂躁计数 |
| --- | --- | --- |
| 有目标，MultiMeleeAttack 成功 | 成功并扣除 SP。 | 子能力的施放通知通过资格，增加一次。 |
| 无目标，回退 EmptyAnimatedAbility | 同样成功并扣除 SP，不是发动失败。 | 子能力的固定 true getter 使其被过滤，不增加。 |

父 FirstSucceedGroup 成功后登记所选子能力、发布开始并维护冷却；它不另执行 `ExecuteSpell`，结束 delegate 也只结束父程序。子 `ExecuteSpell` 将自身作为通知参数，未替换成父 Group；共同 Options 保留 SKILL 分类。因此空分支不会由父程序补一次合格施放。此结论来自普通 native 分支与已绑定配置，未作实机／XLua 热更新观测。

项目双监听自然排除了上述 Effect 挂载／天赋程序；技能已成立却选择空施放的资格仍需接入，不能以“发动失败不计数”替代。当前实现范围见 [Elemental](../../architecture/elemental.md#支持边界)。



## 12. 2026-12-04 补核：麻痹层与抵抗掉层时钟

**N**（静态配置／原生普通分支直接证实）、**I**（调用链推断）、**P**（项目建模选择）、**G**（尚未核实）；未运行客户端、未排除 XLua。配置来源为本仓库第三方原表镜像（2026-12-04 查阅，HEAD 17759cc8cdf37388414145d16262a3a06f3ab25e）及已有[本机 Holder 投影](../evidence/elemental-zero-duration-20261105/templates/selected-templates.json)。本次核对当前客户端的原生方法与常量，参见[新增证据](../evidence/palsy-decay-20261204/README.md)。[PRTS 可抵抗状态](https://prts.wiki/w/可抵抗状态) 互证普通抵抗下的 5 秒掉一层及 0.5 秒震颤，但不用于证明时钟重置分支。

### 状态、时钟与事件

- **N**：标准神经爆发对敌的程序先检查 PALSY 异常免疫，再创建 `palsy[stack]` 三层，随后照常结算元素 HP 伤害；麻痹本身是 INFINITY／STACK（实际 cap 3，来源不独立，达 cap 不刷新）。它不以元素爆发恢复 root 为父，也不是有限寿命 STACK 到期机制（Case01 §9.4）。
- **N**：`palsy[stack]` 的启动程序，在宿主有有效普通抵抗 Buff（两个精确键 `status_resistance[inf]`、`status_resistance[limit]`）**或**当前 PALSY 专属异常抵抗 > 0 时，创建以本麻痹实例为父的无限寿命、UNIQUE 的 `palsy_resistance_timer`。已经存在麻痹后，其他普通抵抗 Buff 的 START (36)，或具有正值 PALSY 专属抵抗的其他 Buff 的 LATE_ENABLE (106)，在尚无该时钟时亦会尝试创建。创建时由黑板传入基准 interval=10s。
- **N**：timer 的 ON_START 与 ON_TRIGGER 成功路径调用 UpdatePalsyDecayInterval；该计算过程采样当前 `oneMinusStatusResistance`（属性26）和当前 PALSY 专属抵抗 `r`，设置 `min(10, max(0.03, 10*max(0.001, oneMinusStatusResistance*(1-r))))` 秒。原体 #103457 的 0x181268d22..e41，0.001 来自 0x1871b7e0c 实读 f32，0.03 来自模板参数。调用 PeriodicTimer.Reset #26697 时传 true，写入整个新 interval 与剩余，非保留旧进度。
- **N**：周期到期时重新检查上面的普通抵抗键／专属抵抗 >0 条件。任一成立则对现有 `palsy[stack]` 普通减一层，然后采样抗性计算下一周期；均不成立则只结束 timer，**不减层**。无抵抗时剩余麻痹不会自行随时间恢复。 timer 属于该麻痹实例，最后一层因攻击消费／自然掉层消失时按父子作用域结束。
- **I**：普通抵抗的后获取与初始已持有不是相同采样时点。Case01 的普通安装分支中 ON_OTHER_BUFF_START 早于新实例 enabled／属性贡献；event36 由键名匹配直接尝试创建 timer，因此先持有麻痹、后首次安装普通抵抗、没有其他抵抗贡献时，首次 timer 的开始程序可能采样仍为1的旧 oneMinusStatusResistance（10秒），而非新的0.5（5秒）。这是一条普通安装静态链推断；专属异常抵抗走 LATE_ENABLE 则应在生效后采样。未用实机排除额外通知或热修路径。
- **I**：在 timer 已存在时，抗性变化不连续重算已启动的本周期。例如普通抵抗 50% 初始周期5秒，2秒时改成75%，若仍具有普通抵抗，5秒首次减层后才进入2.5秒下一周期；2秒时撤销普通抵抗且无专属抵抗，则5秒时 timer 结束而不减层。该结论来自上述程序的事件清单和 Reset 路径，不把一般有限时间 Buff 的逐Tick抗性变化套用到麻痹。若短暂撤销再恢复且未到现有 timer 的周期边界，仍沿用旧 timer；到期且无抵抗使 timer 消失后重新获得，则尝试启动一个新周期（采样时点按上条路径）。普通抵抗率减益单独存在但无上述抵抗键／专属抵抗，不触发自然掉层。
- **I**：存在未消费麻痹时再次普通神经爆发加三层至 cap=3，旧 STACK 实例保留（Case01 §8.2），不是重建实例；CreateBuffStacked 在旧已归档 #98487 普通 STACK 分支按给定次数 AddBuff，且每次 incoming OnStart 可能尝试创建 timer。UNIQUE 时钟占位使新 timer 不能替换旧时钟；其 OnStart 即使执行 Reset，也只重置新建时钟本身。故正常已有 timer 的重新加层不刷新其掉层进度。PalsyBuffAdd（#80048 调用 _TryOverflow）是另外的层溢出路径，不在本次核实其触发的特定内容中。
- **N**：自然掉层程序不创建 `palsying` 或发 TriggerPalsy；原生攻击消费才触发 PALSYING 震颤（独立，配置 0.5 秒，非派生），不应把自然掉层当作攻击打断／原有动作恢复。普通抵抗不缩短震颤；[2026-12-12 同版补核](../evidence/palsy-release-20261212/README.md)未发现独立于震颤的额外半秒恢复时间。原表另有 `palsy_trigger`，只在合格 ATTACK_OR_COMBAT 的起始安装，配置 2 秒触发一次，PALSYING／非麻痹中断移除等，不能把自然掉层计时与长前摇的打断时钟合并。
- **N-配置**：专属异常抵抗有实际模板 `enemy_tenaci_abnormal_resist[palsy]`（专项抵抗叠加到阈值后另派生 PALSY 免疫；见原 [资源批次](../evidence/resource-mechanisms-20261114/recovery-elemental/templates.json)）。原表模板 `enemy_tjgly_dive` 有同时包含 PALSY、PALSYING 的多种异常 anti；这两种异常身份可分别被免疫／反制（Case19 的安装前拒绝与移除旧相交异常）。本次未进一步闭合该潜水敌人的实际 prefab 链，因此仅作为配置正例，不据此声称所有敌人现有 immunity 都清除麻痹。**G**：免疫／anti 与特殊溢出、保层概率程序的组合不在普通计时分支结论内。

### 项目对照与建模边界

本次补核前的 `core/effects/elemental/neural.ts:createParalysis` 是无到期时间的独立 Effect，`used` 只在 beforeRelease 增加、重施置0；不查询抵抗或推进专用 timer。普通固定抵抗 50% 的 5 秒自然掉层即已是实际差距。不能通过将麻痹根改成 resistable 的普通 DURATION 或将震颤改成可抵抗来修复：前者会连续变速、且无抵抗时仍倒计时，后者会误缩短独立震颤。

**P**：在已有 Effect 架构内，宿主有效普通抵抗的独立查询／贡献值、层状态以及独立的采样 deadline（无 timer 时为空）足以表达普通掉层，可在麻痹自身 onTick 以当前条件启动／重采样，或以有麻痹父作用域的独立 timer Effect 表达；不需要增加通用 STACK 到期模式或给 Action 加自然掉层逻辑。保留 timer 时不要随层数重置；消耗最后一层和结束麻痹同步撤销相关 timer。当前 `resistance(ratio)` 只注册 RateRule，且仅适用于 resistable DURATION，原来的 `durationRate` 本身不能表达「存在普通抵抗键」与「采样的倍率」这两个不同事实；若统一专属抵抗，建议提供明确可查询的贡献语义而非试造 dummy Effect 反算 rate。具体 API、抗性获得事件对接、是否接入专项反制和行动 2 秒资格属后续范围选择。当前 `paralysis.resistable=false` 与 AUTOMATIC 默认可抵抗掩码不包括 PALSY 一致。自然掉层是专用时钟消费抵抗，不是普通 DURATION 可抵抗资格，也不是被 ANTI_STATUS_RESISTABLE 拒绝的充分理由。

**补核后的项目接入**：标准抗性模块统一查询实际比例，并通过标准 `acquired` 宿主 Hook 在普通 START 和实际 ENABLED 通知麻痹。麻痹以自有 `decayAt` 保存离散采样期限，按前述普通安装顺序执行后获抵抗的早期采样；后续周期仅在有效抵抗仍存在时消耗一层并重新计算。原生首次采样推断未实机验证，长前摇的两秒触发与释放门禁另见 [Case 19 §9](19-effect-selection-and-immunity.md#L186)。见 [Elemental](../../architecture/elemental.md) 及[掉层测试](../../../packages/battle/test/core/effects/paralysis.test.js)。


## 13. 镜匠 S2 的爆发同步重入与唯一恢复控制器（2026-12-04）

本轮只核实 EP-03 的实际反例，不改变项目实现。当前安装 DLL（SHA-256 `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`）、metadata v29（`b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`）均已重新定位，旧方法编号 #67763／#67762 对应当前 #68304／#68303。证据分别归档：[恢复控制器与 Buff 时钟](../evidence/caledo-ep-controller-20261204/README.md)、[转伤 EP 准入](../evidence/caledo-ep-admission-20261204/README.md)、[镜匠实际绑定、伤害值与天赋](../evidence/caledo-s2-damage-talent-20261204/README.md)。

当前安装的技能 Prefab 与 Holder（索引 5928、5932）实际装载 `caledo_s_2[damage_convert]`／`caledo_t_1`，不是未绑定的模板。配表数字通过本机镜像独立提交 `9a71210244df6a1db918b9637a43418c4727a5fd` 只读提取（项目固定子模块 `17759cc8` 尚无镜匠条目，未变更子模块）。镜像与安装资源来源区分保存；[PRTS 镜匠](https://prts.wiki/w/镜匠) 提供多型爆发观察说明，不代替静态原体。本节以下 **N** 为已核实的普通 native／实际配置，**D** 为固定镜像资料，**I** 为该组合路径推导，**G** 为证据或项目决策边界；未运行客户端、未核实活跃 XLua 与特殊 GameMode。

### 13.1 精确同步顺序

| 顺序 | 当前直接证据及实际效果（N） |
| --- | --- |
| 1 | `Entity.SetEpInternal` #68167 先写本型 EP（0x1807404de；耗尽路径 0x180740565 写零），0x1807405c2 同步调用 `OnElementBreak`。其他型不在此清零。 |
| 2 | `OnElementBreak` #68304 检查已有恢复 flag，未恢复则选择本次时长，0x18075d073 写唯一 recoveryType，d094 派发 BeforeStart。此时 recovery flag 仍为 false。 |
| 3 | d0a7 调 `_CreateBrokenBuff` #68302：清追踪列表，再同步 AddBuffById→NewBuff→OnStart→RunActions(event0)。安装、一次性输出、可能的嵌套业务全部返回后才追加得到的根 Buff 引用。 |
| 4 | d0b5 调 `_StartEPRecovery` #68303：正时长的普通路径先写本栈帧 total／elapsed=0（0x18075dddf、dded），再置 isInBreakRecovery=true（ddf6）；setter #68296 发布 flag、登记提供 EPFreeAll（异常21）的自身 modifier、派发 OnEPBreakStart。 |
| 5 | setter 返回后，0x18075de1d 才执行 `SetAllEpInternal(0,true)`，其各型触底回调因已恢复被拒绝再次建立。 |

所以顺序是 **本型清零 → 安装爆发及 ON_START 输出 → 建立 EPFreeAll／开始恢复通知 → 全型清零**，不是全型归零后再执行 Buff。旧案例的先创建后启动在当前版得到复证；具体方法、选中指令及分段入口见控制器证据。

[当前 Holder 和两张固定表的定向投影](../evidence/caledo-ep-controller-20261204/roots.json) 进一步闭合实际输出：我方 Character 的侵蚀（WATER）根创建派生 char 子项，其 ON_START 先加永久减防再施加物理 HP 伤害；灼燃（FIRE）char 子项先装减抗派生再施加法术 HP 伤害。两者在步骤3内同步发生。ANGER 根在同一分流创建独立的 `ep_break_anger_char`，该子项不绑定根结束，周期真实伤害；不是步骤3内新的一次物法 HP 输出。

### 13.2 场景 A／B 的实际准入

`ApplyElementDamageBasedOnDamageValue.Execute` #100496 解析 BUFF_OWNER 为来源、MODIFIER_TARGET 为目标，检查原 HP Modifier 未取消、工作值为正、目标 alive 和物法分类，按当前工作值×黑板比例计算 EP。构造 #73052 新建普通 EP/MINUS Modifier（ANGER），sharedFlagMask=0，不继承原 HP 的忽略限制标志；构造阵营验证只排除 NEUTRAL。0x18116afa2 同步调用 `Entity.ApplyModifier` #68202，force=false、非 skip，调用后节点返回 true，不以 EP 实际成功为条件。

普通接收 `_OnApplyingModifier` #68204 内联 OnTakeEPDamage 普通分支，force=false 时检查 EPFreeAll／不可伤并取消，仍可通知 EP 接收程序；返回 ApplyModifier 后检查取消。实际提交 #68220 的 EP 分支 0x180735aaa..ab1 再无条件检查 EPFreeAll，未命中才调用 #68221 读本型当前 EP 加 finalDelta 并写回。没有镜匠专属准入、force、skip 或按元素型相异判定的恢复豁免。详见[准入证据](../evidence/caledo-ep-admission-20261204/README.md)。

- **场景 A（I）**：侵蚀／灼燃的开始输出位于步骤3，若其他许可仍成立，转出狂躁通过正常准入；此时实际 ANGER EP 尚未被外层清零，只有这次转换足以耗尽它时才重入狂躁爆发。普通不足量转换不会自动使第二型爆发，外层随后清零的是恢复写入。
- **场景 B（N/I）**：已经建立 EPFreeAll 后，普通物法伤害转出的狂躁 EP 被拒收，不修改本型 EP、不新建恢复轮次。转换节点仍返回 true，故原来的 HP 减伤节点不会仅因 EP 拒收而被跳过。

同型边界（G）：#68167 检查的是本次新值是否 ≤0，不先比较旧值正负；#68221 普通加法写回也未见 oldEP>0 守卫。未建立恢复期间，同型零值写入也不能仅凭型别或旧零值宣布绝对不可能再入。这里没有验证可使该内容递归同型的实际配置，不从静态入口推导无限重入，也不在本轮决定项目已有正实际损失才触发的守卫是否修改。

### 13.3 两个爆发效果，只有一个恢复状态

当前 EPController 的实例字段只有一份 recoveryType (+0x10)、flag (+0x20)、追踪列表 (+0x28)、total (+0x30)、elapsed (+0x38)，另有 owner。没有各型独立恢复预算。#68304 在创建根前写 type，#68303 **不写 type**，只写本次预算；#68296 相同 bool 的 setter 提前返回。这几个写点在普通嵌套中产生下表结果（I，假设两次均成功安装、正预算且宿主存活）：

| 调用节点 | recoveryType | flag | total | 追踪列表 |
| --- | --- | --- | --- | --- |
| 外 A 进入创建 | A | false | 尚未写本次 | 清空 |
| 内 ANGER 创建完成、启动恢复 | ANGER | true | ANGER 预算 | [ANGER] |
| 外 A 创建返回、启动恢复 | **ANGER** | **true** | **A 预算** | **[ANGER, A]** |

内层 true 首次登记 EPFreeAll，开始通知只派发一次；外层 setter 同值短路，但仍覆写 total／elapsed 并清五型 EP。故最终**恢复类型取内层狂躁、时间取外层爆发**，不是先或后普通意义上的整槽覆盖，也不是两个恢复时钟并行。

两个根 Buff 的期限在各自安装时由对应黑板写入；#66875 BuffContainer.Tick 调各自 #66647 OnTick，按该 Buff 的预处理时间步长扣寿命、独立到期。普通 Entity.OnBuffFinish #68226 只完成自身结束通知等，不写 EPController。控制器 #68299 独立按恢复速度推进 elapsed；到期写满五型 EP，再清计时、setter false、撤自产 EPFreeAll、发当前 type 的结束通知并清**引用列表**，不逐项结束仍存活的根 Buff。具体 Buff 的派生 Lifetime、特殊事件监听另行生效，不从恢复或根的先后结束推导统一清场。

现行镜像 WATER／FIRE 对我方角色各10秒、ANGER 15秒（标准速度），ANGER char 周期1秒且非派生。故该正常重入例的恢复窗口是10秒，期间判定为狂躁恢复；窗口结束后可正常接收 EP，而仍有自有寿命的狂躁输出可以继续。该结论是当前普通静态调用及独立配置的组合推断，未实机观测。

另一个实际消费者是控制器 `ReduceEpBreakCooldownDuration` #68300：遍历其追踪列表、对有效 Buff 调 SubtractRemainingTime、删失效引用；再减**唯一控制器** total 并立即刷新 EP，达到预算则执行正常恢复结束。它不是任选一个爆发根的私有恢复时钟。恢复结束后的独立输出不应再因新一轮的缩时被一律处理；当前这份追踪关联系列不是宿主全部存活爆发效果的同义词。

### 13.4 镜匠转伤、取消与天赋

- **伤害基数（N）**：实际 S2 模板 event10 依次筛选未取消的物理／法术伤害、ApplyElementDamageBasedOnDamageValue、DamageScale。#100496 读取当前 Modifier.value（#73027）乘比例，再走 EP 公式；#100394 最后读同一工作值、按 `damage_resistance` 执行 one-minus 乘法。当前固定镜像 S2 各等级比例均为 .15／.3。因此普通可修改的工作伤害 D 先尝试 D×.15 狂躁损伤（再计算正常 EP 抗性／来源增益），然后本笔 HP 工作值降为 D×.7。不是原始攻击力、最终扣除 HP 或 D×.7×.15。
- **取消／护盾（N/I）**：#68246 的普通接收在无敌／免伤／miss 取消后才通知 Buff；FilterDamageModifer #102696 检查取消，转换节点也检查有效正值。先前已取消或将工作值归零则不转换；先前减伤后的工作值作为基数。已经执行的同步 EP 不因后来接收钩子取消或最终 HP／ES 结算全吸收而回滚。普通 ES 应用发生在 #68220 的最终提交，不是此前工作值。具体屏障或次数盾优先级看实际接收顺序，不能把所有盾一概视为先于转换或全部事后免伤。证据不涵盖全部特殊保护 flags 与热修。
- **天赋（N）**：实际 `caledo_t_1` event24 晚启用检查是否恢复中，再按类型分流；event69（恢复开始）使用 `IsTargetInEPBreakRecovery` 的 typed ANGER 查询选择值，event70（恢复结束）／event25（禁用）清零。#103090 先读 active，再当 checkRecoveryType=true 时读取控制器 +0x10 的单一 type 比较配置的 ANGER。贡献为最大生命值比例的自然回复属性，不是普通治疗或检查尚存狂躁 Buff。
- **倍率（D/I）**：本轮固定镜像非狂躁恢复均为最大 HP 的2%/秒；狂躁恢复精一3%（潜能5为5%）、精二6%（潜能5为8%）。上述双爆发例内层开启恢复时类型已经是 ANGER，故取狂躁倍率；外层不重播开始事件，仍保留该贡献；恢复结束时清零，即使独立狂躁 Buff 尚存也不因此继续回复。其他特殊类型改写而未产生对应事件的情形，不从当前类型自动推定已登记属性必然刷新。

### 13.5 项目差距与待决架构（不修改契约）

现有 `commitDamage` 在安装根前先将五型 EP 归零；`burst.create.registerBurst` 又在根 onInstall 的一次性业务之前抢占唯一槽。两者分别与上述两个原生写点冲突。如果只移除接收的槽位检查，其他型已经归零而不会表达本次实际 EP 损失。若只增加多型 Burst 槽，又会错误地产生多份恢复时钟、重复清零／回填、错误读取天赋类型或某个非控制根结束时提前解除免疫。

**待审建议**：保留一个恢复控制器，将恢复状态（资格、当前类型、预算、进度及本轮缩时追踪关联）与独立爆发 Effect 生命周期分开。开始中的普通接收仍遵守所有原有许可；只有恢复实际建立才开启 EPFreeAll 等价拒收，不能因根已登记自动拒绝。每次触发型写入与根的同步安装保留真实报告；外层恢复启动读取最新同步状态，按已核实的写点更新预算而不覆盖内层类型。实际爆发效果的到期／输出独立于唯一恢复时钟。是否以显式 STARTING／ACTIVE 联合、独立 Recovery Ref 或其他等价最小结构表达，由下一轮设计共同确认，不在本案提前定 API。

需同时评估 `getCurrentBurst/currentType`、EP 损伤／治疗与 Targeting 的拒收条件、`burstStarted/burstEnded` 和恢复开始／结束通知的实际时点、`reduceDuration` 的控制器归属、Web 单 EP 条投影及褐果等已有消费者。验收应能区分真实内层耗尽、不足量的转换被后续全型清零、已恢复的普通 HP 转伤仍减伤但不扣 EP、两个根按各自时钟结束、恢复按外层预算起止而类型为内层、接收取消前／后的转换、普通 ES 最终吸收、缩时只处理本轮追踪实例。保持项目既定 Tick 调度，不为 ±1 Tick 或未证明的特殊递归扩大模型。

## 14. 2026-12-05 补核：根时钟与同步恢复边界

同一客户端指纹下的普通静态路径补核，沿用第13节证据等级；未运行游戏或排除 XLua。不由这些结果推导项目必须复制原生宿主内调度。

### 14.1 恢复变速不等于所有爆发业务变速

**N**：除 EPController #68299 每次采样恢复速度外，Buff #66776 `_PreprocessDeltaTime` 在实例 `m_isEPBreakBuff` 为真时，以宿主 `epBreakRecoverSpeed` 乘时间步长；不另检查恢复 flag、类型或控制器追踪列表。#66647 `OnTick` 的后续周期计时、有限寿命和 elapsed 使用这一预处理步长。#66613 Reset 通过 #66774 `_InitIsEpBreakBuff` 按自身 Buff key 查 EPBreakBuffDB 的 elementBuffs 列表；五型标准根 key 命中，普通派生及独立子 Buff key 不命中。详见[时钟取证](../evidence/ep-recovery-clock-20261205/README.md)。

| 内容 | 变速的直接作用面 | 派生／独立业务 |
| --- | --- | --- |
| 五型爆发根 | 自身有限寿命 | 不以当前控制器是否仍在恢复为前提。 |
| 神经、侵蚀 | 根寿命 | 独立眩晕／麻痹、永久减防不因根时钟直接变速。 |
| 灼燃 | 根寿命 | 双方减抗随派生关系撤除，一次性伤害仍于安装发生。 |
| 凋亡 | 根寿命 | 双方周期伤害、我方 SP 程序及敌方减攻缓动在非根 key 的派生程序内，按自身普通步长；根结束清理派生链。 |
| 敌方狂躁 | 根寿命 | 派生子程序按普通步长每秒输出，根结束清理。 |
| 我方狂躁 | 根寿命 | 独立 `ep_break_anger_char` 的 15 秒期限与 1 秒周期不直接变速，也不随根结束。 |

**I**：即使控制器与某个根以同一属性推进，二者也不应共享一个剩余量。改变速度会改变根所辖业务可存续的世界时间，不意味着子项每秒伤害的周期本身也按速度缩放。酒神 S3 的实际增量条件仍限于第9节核实的神经恢复；本节并非声称已有全型变速干员正例。第9节缩时操作按追踪根扣剩余量，并重算控制器预算；独立狂躁 char 不属于根引用列表。

### 14.2 开始输出令宿主死亡／离场

**N**：#68304 普通分支在 `0x18075d0a7` 调用 `_CreateBrokenBuff` 返回后，直接在 `d0b5` 调用 `_StartEPRecovery`，无再检查 alive、离场、flag 或成功安装引用的分支。#68303 的常规写入同样不作上述资格检查；#68166 / #68167 的强制 EP 写入可以越过 alive=false。

**I/G**：若开始输出已经击杀宿主但同步调用正常返回、控制器及宿主所需对象仍可访问，普通代码仍继续启动恢复。没有证据保证任意死亡／离场回收路径均保持这些前提，不能宣称无条件重建恢复成功。项目对失去存活／Lifetime 资格的宿主停止续执行，是独立的生命周期政策选择，而非声称原生此处存在保护。见[边界取证](../evidence/caledo-recovery-boundaries-20261205/README.md)。

### 14.3 外层零预算覆盖内层正预算

**N/I**：若嵌套的正预算已正常开启唯一恢复、之后外层以零预算续执行（并且通知不另行改变控制器），#68303 依次写 total=elapsed=0、同值 setter true 不重复发布、强制清零五型 EP，重读预算后立即填满五型 EP，调用 setter false。#68296 先发 BeforeFinish（此时 EP 已满，原恢复 flag 仍真），再撤 flag 与该控制器提供的 EPFreeAll、发当前内层类型的结束通知、清追踪引用列表；不逐项结束仍存活的根，也不清 recoveryType 字段。普通零期限外根在安装输出执行后即时清理、返回 null，不作为有效根追加。此例同步结束恢复，不等待下一 Tick；已经发生的一次性输出和独立狂躁不回滚。尚未发现当前标准内容中实际使用此零外预算组合，不将静态边界当成实机演示。

**待审（P）**：恢复归 Elemental 能力而非根 Effect；根寿命利用现有 Effect 时钟，派生周期业务不再依靠根已流逝时长计算。控制器启动与单次爆发通知分离，结束恢复只清本轮追踪关联。具体状态、接口和推进顺序仍待架构方案确认，本文不修改已生效的 Core 契约。

## 15. 侵蚀减防的耐久资格（2026-12-09）

[D：固定第三方镜像 `9a71210244df6a1db918b9637a43418c4727a5fd`] 对照 §3 的两条侵蚀程序：`buff_table.json` 的 `ep_break_water_enemy` 为 INFINITY、STACK、`isDurableBuff=true`；`ep_break_water_char` 为普通有限父项，`battle/buff_template_data.json` 中其 ON_BUFF_START 的 CreateBuff 所携 `ep_water_def_down` 同样是无限、STACK，却为 `isDurableBuff=false`。故永久性不推出耐久性；敌方元素侵蚀减防参与耐久清洗保留，我方物理侵蚀独立减防不参与。两张固定表的 SHA-256 分别为 `2a37e275c319d72f005f72a1ecf08cade852a3f3223db9d4030416bc53fbcb54`、`e5ba32f7e9953e352bd4f813ffa45de61674e18aae18f5e8e40a4d22583fcdf2`，路径前缀为 `assets/arknights-game-data/zh_CN/gamedata/`。普通有名单清洗的原生证据见 [Case 01](01-buff-installation-and-parent-scope.md)，本次仅补核固定表字段，不新增客户端扫描。
