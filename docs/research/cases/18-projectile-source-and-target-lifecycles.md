# Projectile：Source 与 Target 生命周期

研究日期：2026-10-21，项目对照 `c40d79b5`。本轮只确认来源／目标的死亡、撤退、暂时消失及其对普通弹道的影响；不设计 Definition、State 或新接口，不修改源码。

## 1. 证据与三个不同的资格

依据本机原生 fallback 与实际 Prefab；没有执行客户端注入、实机录屏或核实活跃 XLua 替换。客户端身份、选定原生指令、代表配置与校验值见 [manifest.json](../evidence/projectile-lifecycle-20261021/manifest.json)。

| 资格 | 原生检查 | 与其他资格的区别 |
| --- | --- | --- |
| 实例身份有效 | `ObjectPtr.IsValid / Lock`，保存的身份与对象当前身份一致 | 不要求 alive，不检查暂时消失或挂点空间资格 |
| 仍存活 | `ValidAndAlive`：身份有效，再调用 `Entity.alive` | 普通 Entity 要求状态机运行且 HP > 0；Character 另排除 dummy／dying |
| 参与空间／普通索敌 | Collider、isDisappeared、TargetFree 等各自检查 | 暂时消失可以禁止普通索敌，却保留有效且存活的身份 |

这不是一套可以互换的“Unit 有效性”判断。`ObjectPtr.IsValid` 的闭合体为 `0x185159fc0`；`ValidAndAlive` 的闭合体是 `0x18449ab40`，后者额外调用 alive。不能因名字里都有 valid 就混为一个契约。

分项记录：[死亡与撤退](../evidence/projectile-lifecycle-20261021/target/REPORT.md)、[暂时消失](../evidence/projectile-lifecycle-20261021/presence/REPORT.md)、[来源与伤害](../evidence/projectile-lifecycle-20261021/source-damage/REPORT.md)、[来源依赖](../evidence/projectile-lifecycle-20261021/source-binding/REPORT.md)。下文区分直接证实与代码推论。

## 2. 原目标死亡、撤退和暂时消失

以下是普通 Advanced／Paracurve 追踪和已保存原目标的保底入口，不泛化为所有特殊运动。

| 原目标状态 | 运动读取位置 | Reached／Stop 的原目标保底 |
| --- | --- | --- |
| HP 已归零，尚未回收，挂点仍有效 | 仍可读当前挂点，包括死亡动画中的位置变化 | alive=false，拒绝 |
| 普通撤退完成，身份已回收 | 使用最后保存的目标坐标 | 身份失效，拒绝 |
| 标准路线暂时消失，身份和 HP 仍有效 | 挂点仍可读，不必立即切记忆坐标 | 不检查消失本身，可以进入 Hit；后续接收规则另判 |
| 之后在别处重新出现，仍是同一身份 | 后续追踪可读新的挂点位置 | 重新检查当时资格；仍受已命中／已尝试政策约束 |

不能统一表述为“目标不在场就停止追踪”，也不能统一表述为“死亡瞬间就冻结目标坐标”。普通位置读取只在目标挂点身份失效时退回记忆样本。

### 2.1 死亡与撤退的先后

`Entity.FinishMe` [66633] `0x1806f3360`：

```text
记录终结原因
StateMachine.Stop
OnFinish：清理单位的相关业务
GameMode.DestroyEntity：根据原因决定立即或延迟回收
```

状态机先停止，所以即使 HP 仍为正，已经 Finish 的 Entity 也不再 alive。死亡归零则更早就因 HP=0 不满足 alive。

默认 GameMode 对普通死亡采用延迟回收；因此存在 `身份仍有效 && alive=false` 的真实窗口。普通 Character 手动／静默撤退经 `Withdraw` [75944] `0x180a33970` → `Character.FinishMe` [75971] → Entity.FinishMe → 即时回收。死亡式撤退则沿死亡原因采用延迟回收，不与普通撤退混用。

`BObject.OnRecycle` [65035] 在注销后清零实例身份。重新部署或对象池复用会取得新身份，不会使旧弹道引用自动指向新实例。

### 2.2 追踪与保底是两条检查

`MountPoint.get_isValid` [71036] `0x1808b5ca0` 只检查 owner 的 ObjectPtr。`BasicMovement.GetTraceTargetMapPosition` [71223] `0x1808cafa0`：

```text
挂点身份仍有效：读当前挂点坐标，并由追踪运动保存本次样本
挂点身份失效：使用记忆坐标
```

这里没有 alive 检查。普通追踪不会仅因原目标 HP 归零统一 Stop。

`Projectile._DealHitTraceTarget` [71375] `0x1808db940` 则要求保存身份有效且 alive，不查询挂点、坐标、空间碰撞、isDisappeared 或普通索敌限制。通过后才设置原目标保底尝试标记并进入命中；命中历史仍独立生效。

**代码推论**：某次 Reached 因 dead／invalid 拒绝时，没有消耗保底尝试标记；如果同一身份后来恢复资格且弹道尚存，Stop 仍可重新检查。这不表示普通死亡／撤退会恢复旧身份，也不取消已经成功取得的尝试标记或命中历史。

## 3. 暂时消失保留什么

对已能正常切换状态的运行中 Enemy，路线调用链为：

```text
DisappearCheckpoint.OnBegin → SetDisappeared(true)
  → Enemy 状态机切到 DisappearState
  → 状态效果／渐隐／GameObject 停用
  → 保留 Entity 身份、HP、Transform 和 MountPoint

AppearAtPosCheckpoint.OnBegin
  → 设置同一单位的新位置
  → SetDisappeared(false)
  → 退出消失状态并恢复表现
```

定位：`BasicCursor.DisappearCheckpoint.OnBegin` [70207] `0x180898ac0`；`AppearAtPosCheckpoint.OnBegin` [70216] `0x18088ff90`；`BObject.SetDisappeared` [65027] `0x180662be0`；`Enemy.OnDisappearChanged` [76479] `0x180a70650`。

SetDisappeared 修改标记并调用前后回调，没有注销、清零 UID 或停止整个状态机。消失 coroutine 停用 GameObject，但 retained Transform 仍可被 MountPoint 读取；停用不是对象销毁。DisappearState 还施加 BLOCK_FREE、INVINCIBLE、UNBALANCE_IMMUNE；这些不会直接把 HP 清零。

普通索敌有直接拒绝：`Entity.get_isTargetFree` [66501] `0x180706b40` 检查 isDisappeared 并返回 true。已有弹道的原目标保底不调用该查询。因此，**无法被普通索敌选中，与已有弹道不能再命中，不是同一个结论**。

这里“允许命中”只指 Hit 入场、回调和历史／次数；伤害、治疗、附着等后续操作仍有各自接收条件，不能据此声称消失期间一定扣血。原生的这个例子也保留坐标，不应被描述为数据层面真的没有位置字段。

SetDisappeared 自身还会同步派发事件和 Buff 回调。具体 Content 可以借此另行杀死／终结单位；上面的结论以回调之后身份和 alive 仍成立为条件，不替任意内容提供存活保证。

2026-11-07 补核：初始化首路点另有边界。UID 与位置已经建立，但状态机可能尚未启动；消失标志和同步回调可以先于成功进入 DisappearState。首 APPEAR 也可能只改位置而不产生同值出现通知。具体创建、登记及状态切换条件见[案例 13 第 9 节](13-route-and-movement-timing.md#9-checkpoint-参数与首路点时序2026-11-07-补核)，不将上图无条件推广到构造过程。

### 2026-11-05 复核：哪些单位使用消失

需要区分底层字段覆盖范围和实际机制需求，不能按敌人种类给消失能力列固定名单。

- **底层声明：** `isDisappeared` 的 backing field 定义在 BObject，见 [BObject.json](../evidence/blocking-native-20261023/competition/BObject.json)；Character 和 Enemy 分别声明自己的 `OnDisappearChanged` 覆盖，见同批次的 [Character.json](../evidence/blocking-native-20261023/modes/Character.json) 和 [Enemy.json](../evidence/blocking-native-20261023/modes/Enemy.json)。字段和响应入口广泛存在，不证明每个继承者都有实际切换场景，也不能把 Enemy 的 DisappearState 行为推广到 Character。
- **实际使用：** 普通敌人可以因关卡路线的 DISAPPEAR 指令使用消失，不要求该敌人具有专属消失技能。仓库六份关卡 fixture 中，[level_act1autochess_h07_02.json](../../../packages/battle/test/fixtures/arknights/level_act1autochess_h07_02.json) 的普通波次明确引用六条带 DISAPPEAR 的路线，涉及 `enemy_1427_lrnazg`、`enemy_1430_lrrook`、`enemy_1042_frostd` 三种配置、七个计划出生实例。其中五条还有 APPEAR_AT_POS，route 4 没有，不将全部六条概括为完整消失／出现对。
- **关卡机制也可施加：** PRTS 社区资料 [TO-6 最难坦诚](https://prts.wiki/w/TO-6_最难坦诚) 的兔子洞说明，进入入口的地面敌方单位在延迟后进入消失状态，再经出口及其预设路线出现。这进一步说明使用需求可以由外部机制决定，而非单位固有种类决定。查阅日期：2026-11-05。
- **非路线触发的正例：** “越长尘”（SH16，`enemy_1302_ymtro_2`）装载乘客时令其消失，卸载时设置位置并取消消失。社区资料提供线索，本机配置及直接 native 调用已在下节闭合。该例不证明乘客没有路线，而是证明消失切换可由路线之外的业务控制。

上述样本不能推算全游戏的种类数或实例数；本轮没有全量统计，也没有穷尽干员、召唤物和装置的实际切换场景。隐匿、仅隐藏模型及尚未创建的 hidden 预置不计入消失。此处只记录使用范围，不决定 Presence 是否应成为所有 Unit 的必备状态。

### 2026-11-05 本机复核：越长尘装卸乘客

本轮读取当前客户端，DLL／metadata 指纹与下节 HP／EP 接收复核引用的新版本一致。输入、复跑脚本、原始资源对象和指令见 [presence-passengers-20261105](../evidence/presence-passengers-20261105/README.md)。限定普通 native 分支，没有运行完整游戏或核实活跃 XLua。

**资源绑定直接证实：** 本机 `battle/enm_pfb_12.ab` 的真实容器条目 `enemy_1302_ymtro_2.prefab` 指向 Root Enemy，后者的 `_modes[0]` 指向 Default。其 `Talents/Bus` GameObject 同时承载 Talent 与 DurbusAbility；实际外部 MonoScript PPtr 解析为 `Torappu.Battle.Abilities.DurbusAbility`。Default 的 `_generalAbilities` 为空，不能将其写成该数组显式引用 Bus。

**天赋接入：** 当前 `UnitMode._InitTalents` 收集并设置子天赋的 parent mode；`BasicTalent.Awake` 保存组件查询所得 Ability，`DoAttach` 将其交给 `Ability.Attach`，再通过对应虚槽进入 DurbusAbility 的 `DoAttach`。这是 Talent 子树的能力装配路径，不是仅凭子 GameObject 名称判断会执行。

**装载链：** 搜索开关开启且相应分支通过时，`DurbusAbility.OnTick` 94367 → `_SearchPassengers` 94347 → 从候选集合读取乘员、检查资格并登记 → `0x180fa5e80` 直接对该乘员调用 `BObject.SetDisappeared(true)` → `OnPassengerAdded`。布尔实参由 `mov dl, 1` 形成，接收者 `r12` 来自当前候选，不是 Bus 自身。

**卸载链：** 本例 Ability 分离清理的非杀死乘客分支进入 `ReleaseAllPassengers` 94353 → `_ReleasePassenger` 94362 → `_DoReleasePassengers` 94363。零延迟配置选择直接卸载；后者先在 `0x180fa5197` 对乘员设置位置，再于 `0x180fa51a4` 以 `EDX=0` 调用 `SetDisappeared(false)`。接收者来自其 `Enemy passenger` 参数。

本例 `_useHostRoute`、`_passengerToNearestEndPoint`、`_passengerUseBranchRoute` 均为 false。两次消失切换直接发生于 Ability，不经过 `BasicCursor.DisappearCheckpoint`／`AppearAtPosCheckpoint`；这足以证明非 Route 指令触发的实际使用，不表示整关没有 Route，也不推广成其它装卸配置均不改路线。当前 `BObject.SetDisappeared` 66007 在 `0x1806aff06` 写标志并执行相应前后回调，本体没有将这次切换改写为路线指令。

### 2026-11-05 复核：消失与 HP／EP 接收

本次只复核已经归档的 2026-11-02／03 接收、治疗及 EP 计时材料，没有重新读取客户端、下载资源或执行游戏。它们采用较新的同一组输入：DLL SHA-256 `cf7956bf88a61986859ef55c026d231713e2d12cf69ffd9a19779ab491cf76ff`，metadata SHA-256 `e58fb854ae519bc22f7d8bc7ac83502425a51b896a907a3374f5215202f9caa5`；与本案 2026-10-21 的路线消失批次分别引用，不混用方法编号。下文方法按各 JSON 的 `result.bodies[].methodIndex` 或 fragment 中的完整方法名定位。

**直接证实：消失标志与 DisappearState 的 INVINCIBLE 修正有各自的接收条件。** 下表限定存活目标、合法数值输入、普通非 skip 路径，且没有其它内容回调取消或改写分类：

| 业务 | 已归档普通 native 分支 |
| --- | --- |
| HP 伤害 | `Entity.OnTakeDamage` 67709 在 `0x18072b9a6` 先检查 `isDisappeared`，成立则在 `0x18072bde2` 执行 `Modifier.Cancel(0)`；这个分支早于 `force` 判断，不只是依赖 DisappearState 的 INVINCIBLE。 |
| EP 损伤 | `_OnApplyingModifier` 67667 的 EP 损伤分支在 `force=false` 时检查 EP_FREE_ALL，再调用 `IsUnhurtableWithModifier` 67664；后者检查 INVINCIBLE 或 `isDisappeared`。消失时直接返回不可受伤，不走后面的 `0x100` 旁路判断。`force=true` 会跳过这项普通接收检查，但其它回调及最终提交仍有自己的条件。 |
| HP 治疗 | `OnTakeHeal` 67710 及其内联普通分支检查 HEAL_FREE，未将 `isDisappeared` 或 INVINCIBLE 作为治疗门禁。标准 DisappearState 的上述三个标志不含 HEAL_FREE；因此不能仅因消失就推定显式 HP 治疗必然拒收。 |
| EP 回复 | 正向 EP Modifier 不进入 EP 损伤专属接收分支。`DoApplyModifier` 67683 的 EP 提交检查 EP_FREE_ALL；getter 67517 只读取该异常标志（21），不读 `isDisappeared`。所查链没有因标准消失本身拒收正向 EP 回复的条件。 |

证据：HP 拒收见 [native-damage.json](../evidence/nymph-action-settlement-20261103/damage/native-damage.json) 的 67709；普通分流及提交见 [native-hp.json](../evidence/attack-addon-order-20261102/hp/native-hp.json) 的 67667／67683；无敌与消失判断见 [native-ep-events.json](../evidence/ep-modifier-events-20261103/native-ep-events.json) 的 67664（`0x180727517..5d4`）；HP 治疗见 [native-hp-healing.json](../evidence/healing-settlement-20261103/hp/native-hp-healing.json) 的 67710；EP_FREE_ALL 见 [native-ep-heal.json](../evidence/healing-settlement-20261103/ep/native-ep-heal.json) 的 67517。HP 主链接收材料已由 2026-11-03 批次重新核对相同输入指令字节，复用记录在 `native-damage.json.result.reusedEvidence`。

**旁路边界：** `ApplyModifier` 67665 的 SKIP_MODIFIER_EVENT 路径不调用上述普通 OnTakeDamage／EP 损伤接收分支；但同时具有 `SKIP_MODIFIER_CONSIDER_UNHURTABLE`（`0x8000`）时，仍在 `0x180721360..3ed` 检查消失／不可受伤并可取消。不能概括为所有 skip 都穿过保护，也不能把普通伤害结论扩大成一切 HP 写入。正向治疗、生命复原、直接 setter 与 HP／EP 损伤应分别判断，相关治疗阶段见[案例 29](29-hp-and-ep-healing-settlement.md)。

**推进范围：** 已归档 [schedule-native.json](../evidence/elemental-timing-20261102/schedule-native.json) 的 `Entity._UpdateEpRecovery` 67643 按 timer 推进并调用 `SetEpInternal` 67630；这两个所查普通主体不检查消失，外层 `Entity.OnTick` 67697 在 alive 分支调用自然恢复及相关控制器。结合消失不停止状态机、保留身份的证据，只能确认不能把消失统一解释为冻结所有计时；具体 Skill／Ability、Buff 的内部条件、输出与中断政策仍需按相应内容判断，本次没有穷尽它们。已锁定弹体的 Hit、命中历史与这里的资源接收仍是不同结果。

## 4. 来源死亡或撤退后，弹道与伤害分别判断

**直接证实**：普通弩手、维什戴尔普攻／三技能实际弹道没有统一的“来源死亡就停止”政策。它们可以继续运动与命中，受自身寿命、命中行为及显式外部操作约束。

普通伤害 Action 在执行时通过 `Projectile.get_source` [71293] `0x1808dd7b0` 重新 Lock 来源身份；这里不检查来源 alive。随后普通 `ApplyDamage.CreateDamageModifier` [96826] `0x18104a3d0` 分支为：

| 来源状态（弹道仍允许存活） | 普通 ApplyDamage 的 ATK 输入 | 伤害结算的 source |
| --- | --- | --- |
| 来源存活、身份有效 | 执行时当前 ATK | 当前来源身份 |
| 来源已死亡、身份尚有效 | 仍读取当前 ATK | 仍保留来源身份 |
| 来源已回收、旧身份失效 | 发射准备时缓存的 ATK | null |
| 原角色重新部署／对象池复用 | 旧引用不追随新身份，仍使用缓存 | null |

`ApplyDamage.PreprocessForProjectile` [96830] `0x18104aa40` 在为弹道准备伤害 Action 时采样 ATK。`CalculateDamageBySource` [78242] `0x180adf370` 则在执行时读取来源当前属性；无来源回退 `CalculateDamageByAtkNoSource` [78243] `0x180aded30` 明确创建 source=null 的 Modifier。

### 4.1 缓存 ATK 不等于缓存全部来源机制

普通缓存只有 ATK 数值，不包含一份来源 Buff／穿透／计算事件快照。来源失效后，不能凭该数值恢复来源侧实时穿透或普通计算事件。死亡清理已经改变的属性，也不能被概括成“仍使用死亡前完整属性”。

数值采样与来源归属可以独立：真实维什戴尔三技能配置缓存 ATK、同时保留有效来源。它使用专门的缓存弹道计算事件，而不是普通来源计算事件。这说明不应把一个来源引用、一个缓存数值和来源生命周期合为同一事实。

### 4.2 归属的准确范围

source=null 是**伤害结算来源为空**。普通角色输出伤害统计也通过 `Modifier.source → Character.characterId` 取得来源；为空时跳过这条来源角色统计。

Projectile 另有发射时保存的日志 ID，已确认用于弹道生成次数记录，未见它传入普通 Damage／Modifier。不能借它的存在声称来源伤害或击杀统计仍全部保留。最终击杀计数、奖励和任务归属没有在本轮穷尽；与发射历史、伤害来源分别记录。

## 5. 实际存在可选的来源生命周期依赖

暗索一、二技能是闭合的真实案例：

```text
skchr_rope_1 / skchr_rope_2 的 RangedAttack
  → projectile_rope_s1 / projectile_rope_s2
  → HarpoonProjectile，继承 LinkProjectile
  → stopWhenSourceInvalid 恒为 true
  → 推进时检查 ValidAndAlive(source)
  → 来源不再存活或身份失效：普通 Stop，执行收尾
```

`LinkProjectile.get_stopWhenSourceInvalid` [71169] `0x1808d3560` 返回 true；`Projectile.OnTick` [71344] 在 `0x1808d9ddd` 调 ValidAndAlive，失败且允许结束时进入 StopMe。Harpoon 拉拽协程 [71125] `0x1808e3890` 也检查来源与目标的 alive。

因此，来源 HP 归零、身份尚未注销，也足以使这类弹道发起终结。这与普通伤害 Action 仍能读取同一死亡来源的当前属性并不矛盾，它们使用不同资格。该绑定检查本身不检查空间消失；具体 Ability 仍可能通过其他事件独立结束它。

2026-11-18 的[强制位移补核](15-locomotion-native-semantics.md#2026-11-18-补核推拉失衡和地形)记录了暗索钩索的力度采样、持续力衰减、失衡退出和停止后的阻挡搜索。

### 5.1 三种机制不能混为一项

- **来源存活依赖**：上面的 Link／Harpoon 政策。
- **来源管理集合**：managedBySource 在初始化时把弹道加入集合，供内容批量操作。暗索弹道本身这一值为 false，已经证明它不是来源存活依赖的必要条件。已确认的清理消费者是显式 `FinishManagedProjectiles` [98048]；未发现一个可以概括所有内容的“加入集合就自动随来源结束”约束。
- **Ability／Character 清理**：Character 可按配置清理 Ability 的弹道；RangedAttack 也可以在技能／行动结束时清理自己等待的弹道。这些路径调用普通 Interrupt／Stop，不能替换为无回调删除。

**领域边界判断**：需要表达可选的来源依赖，但 `source` 本身不意味着生命周期父子关系。本轮证据没有要求所有 Projectile 都拥有来源绑定，也没有要求为原生托管集合建立一套同名通用框架。后续 Type 设计应保留这项区分，再决定如何复用相同的内容政策。

### 5.2 2026-12-08 补核：陨星 S2 的等待及清理

实际 `skchr_meteo_2` 的 RangedAttack 启用等待炮弹失效、未豁免施法结束清理。原生普通等待分支先等失效，再等缓存动画预算的正余量，故施法占位至少持续至两条件均满足。施法结束清理调用 Interrupt→StopMe，不是 TryEliminate；S2 炮弹配置了停止时原目标保底、未配置强制到达，范围命中只在到达时检查。因此未抵达即被普通清理时只尝试原目标命中，不补发范围命中；正常寿命耗尽同样进入普通 Stop。消除政策与目标资格仍分别成立。证据及版本：[陨星 S2 补核](../evidence/meteorite-s2-lifecycle-20261208/README.md)。

## 6. 来源失效窗口

普通原生死亡存在 HP 已归零、来源身份仍有效的窗口；普通伤害节点在该窗口仍可读取当前 ATK。只有来源身份／属性不再有效时才采用缓存，这与 LinkProjectile 的 ValidAndAlive 依赖分别成立。

例如发射样本为 100、死亡后当前 ATK 为 200，若命中仍处于该有效身份窗口，普通路径读取 200；这是说明用数值，不是某个干员的实测参数。来源逻辑结束、属性可查询和对象回收不可按名称直接合并。

项目的来源回退与生命周期政策见 [Projectile](../../architecture/projectile.md)与[Lifetime](../../architecture/lifetime.md)。

## 7. 调查边界

已足够确认普通追踪、普通结算来源、路线暂时消失、暗索来源依赖及两类真实 ATK 策略。没有推广到所有假死／重生、自定义 GameMode、反射／来源替换或所有特殊弹道，也未穷尽最终击杀奖励统计。此前停止调查中尚未闭合的普通延迟协程统一撤销政策仍保留，不因本轮结论自动解决。

## 8. 多浮游 Ability 的独立身份（2026-12-09）

配置及静态分支：MultiFunnelTrait 按浮游弹道关联的 Ability 获取独立浮游数据，倍率同时受最大叠层与最大倍率限制；换目标重置。耶拉 S2 根引用两个子浮游 Ability，MultiFunnelRemoteAttack 在本体输出后逐 Ability 处理活跃状态；不能把多浮游压成宿主共享的一份叠层和状态。MultiFunnelHitBehaviour 初始化按来源攻击周期建立计时，并响应来源周期更新。至简强化攻击的两段各有本体及浮游输出，配置与 [PRTS 至简](https://prts.wiki/w/至简) 的玩法说明相符；不从公共浮游方法单独推出该具体技能的各段输出。推断及未闭合：跨模式叠层保留、回收延迟、远程弹道 preDelay .6 到首伤连接及寒冷伤害先后未闭合；项目即时首击、逻辑槽身份保留为实现政策。

见 [本批证据和复查入口](../evidence/3a-3b-mechanisms-20261209/README.md)。静态补核不等于实机逐帧验证。
