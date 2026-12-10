# Projectile：运动与命中边界

研究日期：2026-10-21。项目对照为 `refactor/typescript-migration` 的 `c40d79b5`。本轮只确认运动、到达、命中与 Targeting 的关系，不确定新的 Definition、State 或公开操作，也不实施源码重构。

## 1. 证据与结论范围

依据本机 `GameAssembly.dll`、`global-metadata.dat` 及实际敌人、干员、共享弹道 Prefab。版本身份、完整原生指令及代表配置见 [证据清单](../evidence/projectile-boundaries-20261021/manifest.json)。本轮重新生成定位，不沿用旧文档的方法编号或地址。

- DLL SHA256：`583b04ff4d1b1a4b35eaf09d77d936408c25447c9e345ef0463d814b6a123fc5`。
- Metadata SHA256：`d3fede171f92740a6f5dc053c58c7013d3c962db764ad1f05cbe977c074fcd1f`。
- **直接证实**指编译后的原生分支与真实 Prefab 配置相互对应；没有执行客户端注入、录屏或审计本次运行中实际启用的 XLua 替换。
- **架构推导**与**尚未确认**分别标明，不能由组件名称推定完整游戏政策。

PRTS 的 [游戏数据基础：弹道](https://prts.wiki/w/游戏数据基础#弹道) 和 [弹道](https://prts.wiki/w/抛射物) 用于机制对照；运动、计时及命中资格的具体结论以本轮客户端执行链为依据。

## 2. A：共同生命周期，运动可组合，但会触发业务节点

**直接证实**：普通弹道共用 `Projectile` 的实例、时间、到达标记、停止状态和命中历史。`BasicMovement` 继承 `Projectile.Behaviour`，`HitBehaviour` 是另一个独立 Behaviour。实际 `SimpleProjectile` 可以分别组合直线、抛物线和阿米娅专用运动，不需要每种运动重新实现整个 Projectile 生命周期。

关键执行链：

```text
Projectile._InitInline
  初始化共用来源、目标、时间等
  对配置中的每个 Behaviour：Init(同一 Projectile)

Projectile.OnTick
  推进共用时间及根对象生命周期政策
  对配置中的每个 Behaviour：OnTick
    Movement 可以更新位置、报告 Reached 或调用 Stop
    命中 Behaviour 可以处理到达、碰撞或周期条件
```

| 事实 | 原生定位 |
| --- | --- |
| 获取并保存 Behaviour 数组 | `Projectile._InitBahavioursIfNot` [71395] `0x1808dbcd0` |
| 逐项初始化 | `Projectile._InitInline` [71334] `0x1808dbda0`，循环 `0x1808dc0de–0x1808dc16c` |
| Movement 登记到共用实例 | `BasicMovement.Init` [71209] `0x1808cb090`，写入 `Projectile.m_movement` |
| 逐项推进 | `Projectile.OnTick` [71344] `0x1808d9af0`，循环 `0x1808d9e36–0x1808d9f24` |
| 运行时切换 Movement | `GroupedMovement.OnTick` [86955] `0x180d69e50` → 控制器 → 当前子 Movement；`MovementSwitchController.SwitchMovementIndex` [87001] `0x180d72c30` |

`GroupedMovement` 会初始化多个子运动，随后每次只推进控制器选中的一个。切换不创建新的 Projectile，也不重新分配根实例的命中历史。这里有可替换运动的真实调用链，不只是字段推测。

但不能把原生解释为严格纯粹的“Movement 返回坐标，外层统一判断命中”：Movement 本身可以同步调用到达和停止；`HitBehaviour` 的某些配置也可以在接触目标时反向报告到达。原生不存在所有弹道统一先运动、再统一命中的两遍调度契约。

**架构推导**：需要保留运动进度、到达、目标命中、停止这些不同事实；不因此要求公开 `advanceMovement()` / `resolveHit()`，也不要求照搬 Unity 组件系统。

## 3. 定时命中：实际阿米娅配置

**直接证实**：真实 `char_002_amiya` 的普攻和二技能分别引用 `projectile_amiya`、`projectile_amiya_s2`。相应逻辑 Prefab 都是 `SimpleProjectile + Amiya*Movement + EffectBehaviour`，没有 `HitBehaviour`。两者都配置停止时尝试命中原目标；到达派发也可以调用同一个保底入口，不能理解为只允许停止时命中。具体到达／停止顺序见 [停止与终结调查](17-projectile-stop-and-termination.md)。

运动先执行启动散射阶段，然后设置固定剩余飞行时间；两段配置均约 0.15 秒，不能仅将其中一个数当作总飞行时间。后续运动按剩余距离和剩余时间调整速度：

```text
启动阶段结束：remainingTime = 配置的飞行时间
每次推进：
  根据当前目标位置 / remainingTime 计算速度并移动
  remainingTime -= dt
  remainingTime <= 0：
    普攻：Stop
    二技能：Reached → Stop

Reached / Stop 按配置进入 _DealHitTraceTarget
  → 命中仍然有效且存活的原目标，保底尝试标记及命中历史防止重复
```

定位：`AmiyaDefaultMovement.OnTick` [86796] `0x180d560f0`，计时停止调用 `0x180d5635d`；`AmiyaS2Movement.OnTick` [86805] `0x180d56ab0`，计时结束在 `0x180d56d43` 报告到达，随后 `0x180d56d4d` 停止。

因此，**计时分支的命中不以几何碰撞或视觉位置到达为必要条件**。但其运动算法同时在努力按时追到目标，不能将此夸大为“阿米娅通常会明显未到先中”。是否有特定正常场景出现肉眼可见的先命中后视觉抵达，本轮没有录制证明。二技能另有独立的身体正弦动画偏移，它也不参与命中资格。

## 4. B：四种实际存在的命中入口

| 代表 | 运动 / 触发 | 接收者来源与资格 |
| --- | --- | --- |
| 普通弩手 `enemy_1003_ncbow → projectile_crossbow` | 直线追踪；没有 HitBehaviour；到达派发及停止流程都可尝试原目标保底 | 保存的原目标身份，经有效性和存活检查；不重新普通索敌；后续入口防止重复 |
| 空爆 `char_282_catap → projectile_catap` | 抛物线；到达时执行范围 HitBehaviour | 当前落点周围的碰撞候选经 TargetOptions；另有独立原目标保底入口 |
| 实际能力 `sktok_crsbow → projectile_crsbow` | 按方向飞行，Trigger 沿途接触；不要求到达目的地 | 接触候选经存活、TargetOptions 及命中 Behaviour 自身政策 |
| `SelectorHitBehaviour` | 可由到达或周期条件触发 | 具体 Behaviour 调用 TargetSelector；不是 Projectile 根对象必经步骤 |

`projectile_crsbow` 与普通敌人使用的 `projectile_crossbow` 是不同资源。`[uc]skills.ab` 中实际 `sktok_crsbow` 的 MultiRangedAttack 明确引用前者，同对象有 AlwaysTrigger，允许无目标发动。Collider、Movement、HitBehaviour 和发射能力均有实际配置佐证；本轮没有扩查具体关卡摆放。

### 4.1 原目标直选

`Projectile._DealHitTraceTarget` [71375] `0x1808db940`：

```text
如果已经尝试过，或原目标身份无效 / 不再 alive：返回
登记本次原目标尝试
DealHitTarget(traceTarget, force=true)
```

`ValidAndAlive` 的闭合泛型体 `0x18449ab40` 检查 ObjectPtr，再调用 `Entity.alive`，不是只检查 Unity 对象非空。普通 `Entity.get_alive` [66349] `0x180701920` 要求状态机仍运行且 HP > 0；`Character.get_alive` [75822] `0x180a38df0` 还排除 dummy 和 dying 状态。

后续 `Projectile.DealHitTarget` [71347] `0x1808d6c40` **不重新检查阵营、原攻击射程、隐匿、迷彩或 Targetable 限制**。因此，存活原目标在飞行中脱离攻击范围、获得隐匿或迷彩，不会被这条直选路径再次按普通索敌条件拒绝。`force` 仍然受命中历史去重，不能解释成绕过全部规则。

命中随后进入内容动作与 Damage 接收。**保底命中不等于无视无敌或保证 HP 减少**。

### 4.2 到达范围与沿途碰撞

空爆的范围入口：

```text
OnProjectileReached
  → HitBehaviour.OnProjectileReached [86264] 0x180d34fc0
  → Box2dPhysicsUtil.FindTargets_DISPOSE [73944]
  → 当前重叠对象 + 存活 / TargetOptions
  → HitBehaviour.DealHitTarget [86266] 0x180d34840
  → Projectile.DealHitTarget
```

真实空爆配置忽略迷彩，但没有设置忽略 TargetFree。因此附加范围目标可以通过迷彩豁免，却仍受有效隐匿 / 禁选限制；原目标则另有直选资格。原目标已从范围命中时，命中历史防止保底入口再结算一次。不能给主目标与附加目标无条件套同一份 Filter。

沿途入口：

```text
HitBehaviour.OnTriggerEnter2D [86269] 0x180d358a0
  → TrigOrQueueFixedPtrEvent
  → _DoTargetEnter [86267] 0x180d35da0
  → 存活 / TargetOptions / Behaviour 自身资格
  → Projectile.DealHitTarget
```

这条入口不等待 Movement 到达。原生可能排队物理事件，不能据此规定 Stronghold 必须在 Unity Trigger 的原始调用栈同步执行。这个样例只有一次命中预算，也不足以定义所有穿透、多次命中和命中间隔政策。

### 4.3 谁调用 Targeting

`SelectorHitBehaviour._FindTargets_DISPOSE` [86507] `0x180d49d20` 在 `0x180d49de5` 调用 `TargetSelector.FindTargets_DISPOSE`。其他已核实入口分别使用原目标身份、空间重叠或接触对象，并不都调用 TargetSelector。

**架构推导**：Targeting 应由需要筛选接收者的具体命中行为使用；不应成为每个 Projectile 每 Tick 的统一必经步骤。项目当前接口见 [Projectile](../../architecture/projectile.md)，不要求复刻原生 Selector 类。

## 5. 目标移动、死亡和离场必须分开

**直接证实**：`BasicMovement.GetTraceTargetMapPosition` [71223] `0x1808cafa0` 在目标挂点有效时读取实时坐标；挂点失效时返回最后保存的目标坐标。Advanced 追踪分支和 Paracurve 的 `_CalculateNextPosition` 都会刷新该样本。这些普通运动分支没有因为目标 HP 归零而统一停止。

| 变化 | 本轮可以确认 |
| --- | --- |
| 目标移动 | 追踪型运动更新目标位置；不代表所有运动都追踪 |
| 原目标获得隐匿 / 迷彩或离开原射程 | 原目标直选不重验这些索敌资格；附加候选按自身政策检查 |
| 原目标不再 alive 或身份引用失效 | 原目标保底命中拒绝；运动可继续到记忆落点 |
| 目标挂点失效 | 普通追踪 / 抛物线继续使用记忆坐标；不自动推导为整个弹道停止 |
| 标准路线暂时消失、普通撤退 | 已在 [来源与目标生命周期调查](18-projectile-source-and-target-lifecycles.md) 分开核对；暂时消失本身保留身份与挂点，普通撤退完成后身份失效 |

停止、消除与超时见 [停止与终结调查](17-projectile-stop-and-termination.md)，来源死亡／撤退及目标暂时消失见 [来源与目标生命周期调查](18-projectile-source-and-target-lifecycles.md)。本篇仅以必要停止分支说明运动与命中边界。

## 6. 边界与后续证据

共享 Projectile 生命周期不意味着共享全部运动或命中资格：到达、命中和停止各有入口，原目标直选、附加候选、沿途碰撞及独立计时不可互相代替。具体 Damage／Healing 仍有自己的接收规则。

详细分项记录：[运动](../evidence/projectile-boundaries-20261021/movement/REPORT.md)、[命中](../evidence/projectile-boundaries-20261021/hit/REPORT.md)、[实际配置](../evidence/projectile-boundaries-20261021/examples/REPORT.md)。项目接口见 [Projectile](../../architecture/projectile.md)。

## 2026-12-09 补核：回旋、弹跳与同轮攻击上下文

以下为当前客户端静态 fallback 证据，方法编号与早期调查不同。实际普通回旋模板和水灯心 S1/S2 是见证，不代表所有会回旋或弹跳的内容。证据与复查：[回旋弹道证据批次](../evidence/loopshooter-return-20261209/README.md)。

- **出程与回程是同一逻辑弹道，不是两轮攻击。** 普通回旋模板允许首次抵达命中后继续飞行，保底只尝试一次（73421、73430），根 maxHit=1 且不因达到次数而 Stop，返程不重新清历史或另行命中。89706 AdvancedMovement.Comeback 转向当前有效来源；来源失效进入 Stop。允许重新攻击的资格与正常返回事件见 [Case17](17-projectile-stop-and-termination.md#2026-12-09-补核回旋弹道返回与攻击资格)。
- **显式弹跳预算与根命中去重独立。** 实际 BounceProjectile 的 73155 直接返回 false，73154 返回 128，不能从根 keepAlreadyHitTime=.7s 推导全局重复禁令。88997 在默认 `times` 黑板路径初始化剩余跳数 `max(times-1,0)`（0x180ded8d9–0x180ded8e8）；88999 先尝试当前目标命中，再检查余量，有下一目标时消费预算（0x180deccda、0x180ded33f–0x180ded361）。正常有效目标路径 times=3 是首次+两次后续飞行尝试，不是首次+三次；实际命中可更少。
- **历史与当前目标分别处理。** 88999 记当前目标身份，以其位置（失效时按配置用记忆位置）重新查询候选；先从近邻排序名单中选未访问者。若没有未访问者且实际配置允许重复并启用 fix，则在同一名单选不同于当前追踪身份的已访问者（0x180ded023、0x180ded065、0x180ded10e、0x180ded150）。所以 A→B→A 可以，单一 A 不会 A→A；有未访问 C 时优先 C，即便已访 A 更近。77015/77016 直接证实按相对查询中心的二维平方距离主排序；等距次序未穷尽。实际碰撞体半径及 selector 见配置摘录，不从其推出所有候选中心的绝对距离契约。跳与跳之间真实飞行，不能代成同步出伤链。
- **弹道攻击快照与延后附着输出可分离。** 73383 Projectile.Init 从 Ability 复制 miss 标记；73505 弹道动作设置 projectile / ability context，68245 接收端先取 projectile miss 再回退 ability。故同一实例弹跳共享该样本，不重新抽取。实际随首击附着的周期 Buff（Holder 5949）另在后续 event2 调 AdvancedApplyDamage；66755 普通 Buff 动作设置 buff/source/target，不设置 projectile/ability context，100290 不构造新的攻击上下文。虽关联来源弹道，独立周期作用不继承其样本；在项目映射为 NORMAL/RANGED 的独立 Damage 请求（`attackHit=null`），并非新攻击或必然 BUFF attackType。未推及嵌套同步事件。
- **来源输出不是成功命中或实际 HP 损失。** 68202 ApplyModifier 先 BeforeApplying，再 OnOutputModifier，检查 damage 并派 OnOutputDamage，随后才进入目标 _OnApplyingModifier（0x1807338ad、0x180733ae3、0x180733c09、0x180733cab）；68207 转 BuffContainer，66675 按事件11运行，实际 Holder 5948 用该事件累加输出次数。已核实的是应用请求的来源输出阶段，晚于独立计算、早于目标接收；不可按最终掉血或成功命中计数。未断言此前取消的请求也必然派发。

## 2026-12-11 补核：非弹道的独立延迟附着输出

焰尾 T1／T1+ 的普攻配置亦使用独立延迟 Buff：实际 Attack_T1／Attack_T1+ 给选定目标附着对应 `flamtl_t_1[attack]`／`flamtl_t_1+[attack]`，单次 trigger、waitFirst、0.2s；Holder 873／870 在 event2 执行 AdvancedApplyDamage 后结束。当前客户端与 §2026-12-09 回旋补核同指纹：普通 66755 Buff 动作不设置 Ability/Projectile，100290 不构造新轮级上下文。故这条独立延迟路径同样不继承此前攻击的 hit sample，项目映射为 `attackHit=null` 的独立 NORMAL/PHYSICAL/MELEE Damage，并非另起攻击动作；仍执行自身普通 HP 接收。

此配置不缓存 ATK（两种缓存开关均 false、`_baseOnHostAtk=false`、`_noSource=false`）。100294 构造时将 `m_cachedAtk` 初始化为 FP(-1)；100290 在 source 为 Unity-null 且无可用缓存时返回，不凭历史 ATK 补伤，有效来源则走 CalculateDamageBySource，采样届时 ATK。源业务离场但引用仍可解析的短期情况并未闭合，不等同于 Unity-null；不因此规定额外退场取消规则。独立延迟与嵌套同步事件的上下文不能互相推导。实际绑定、当前方法选段和复查入口见 [本次证据](../evidence/pioneer-context-20261211/README.md)。

2026-12-11 同指纹同步嵌套补核：Context.BeginChangeGard #67204→_DuplicateAll #67206 复制而非清空当前 Ability/Projectile 栈，普通 Buff actions 只改其显式上下文字段，退出恢复外围层。因此上述独立延迟附着结论不能推广到实际攻击正在执行时的同步附件或同步 modifier 事件。忍冬 S1/T1 两条实际链见 [Case27](27-attack-additions-and-damage-events.md) 与 [本批选择证据](../evidence/pioneer-context-20261211/README.md#忍冬同步附伤-c2-与公式许可)。
