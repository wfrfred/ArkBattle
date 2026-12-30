# 语义验收

本页索引架构文档中的重要领域契约及其主要验收入口，不是全部测试的目录。具体规则以所属领域文档为准；已有测试或索引条目不构成新增、保留测试的理由。每项共享协议选择一个能够区分正确与错误实现的代表，消费者只验证自身独有的策略和业务结果。

通过合法构造和公开领域操作建立场景，优先观察实际资源、身份、生命周期、空间与时序结果。不固定内部索引、遍历步骤、冗余字段或无业务差异的配置组合。纯算法直接使用独立输入与预期；工程性能承诺由[性能基准](../../packages/battle/bench/README.md)验收，不混入战术语义。新增回归先确定现有代表不能证明的独立结果，优先完善所属套件。

具体内容机制与支持边界以 [Content](content.md) 及[具体内容文档](../content/)为准；支持配置的冒烟不逐干员登记为架构契约。原生依据及尚未接入的机制见 [Research](../research/00-INDEX.md) 与 [Tactical 语义](semantics.md)。测试组织与运行见[测试说明](../../packages/battle/test/README.md)。

## 类型与通用数据

| 架构 | 必要结果 | 主要验收入口 |
| --- | --- | --- |
| [接口约定](api-conventions.md)、[Capability](capability.md) | Definition 推导 Initial 和能力，Ref 恢复精确身份及私有状态，回调与宿主配对，异构集合保持正确类型 | [类型契约](../../packages/battle/test/core/types.test.js) |
| [函数式内核](functional-core.md) | 历史 State 保持可重放，候选查询、状态接续及异常不修改原输入 | [Runtime](../../packages/battle/test/core/runtime.test.js) |
| [接口约定](api-conventions.md) | 可重放查询按需求值，组合保留顺序、短路和唯一性 | [Query](../../packages/battle/test/common/query.test.js) |
| [接口约定](api-conventions.md) | 稳定排序和限量选取、集合差补及去重 | [Order](../../packages/battle/test/common/order.test.js)、[Diff](../../packages/battle/test/common/diff.test.js) |
| [Effect](effect.md#6-时间推进) | Timer 支持首等与变速，每次最多触发一次并保留超期量。绝对周期跳过漏发并保留相位 | [Tick](../../packages/battle/test/common/tick.test.js) |
| [接口约定](api-conventions.md) | 持久集合按键和身份访问，替换与历史版本语义一致 | [Store](../../packages/battle/test/common/store.test.js) |
| [Attribute](attribute.md) | 有效贡献选择、独立来源组合、数值乘区与范围求值 | [Contribution](../../packages/battle/test/common/contribution.test.js)、[Modifier](../../packages/battle/test/common/modifier.test.js)、[Attribute](../../packages/battle/test/core/attribute.test.js) |
| [函数式内核](functional-core.md) | 随机状态显式推进，重放确定，无放回及无消费边界 | [RNG](../../packages/battle/test/common/rng.test.js) |
| [函数式内核](functional-core.md) | Battle 随机操作接续种子并保持历史输入 | [Battle RNG](../../packages/battle/test/core/rng.test.js) |

## Unit、Change、Hook 与 Lifetime

| 架构 | 必要结果 | 主要验收入口 |
| --- | --- | --- |
| [Capability](capability.md) | 能力独立装配，身份全程一致，初始化拒绝互斥组合 | [Unit](../../packages/battle/test/core/unit.test.js) |
| [接口约定](api-conventions.md) | Change 组合先发布最终事实，后继按序接续当前状态 | [Change](../../packages/battle/test/core/change.test.js) |
| [Hook](hook.md) | 候选与顺序固定，调用读取最新登记，新增、删除及同步重入不改旧轮身份 | [Hook](../../packages/battle/test/core/hook.test.js) |
| [Lifetime](lifetime.md) | 请求先于清理，依赖结束后才注销，保留首个原因；重入不破坏既有依赖和终止顺序 | [Lifetime](../../packages/battle/test/core/lifetime.test.js) |
| [Capability](capability.md) | 阵营、职业、阶级、标签独立而不从实体类别推导 | [Classification](../../packages/battle/test/core/classification.test.js) |
| [Capability](capability.md) | 面向受当前许可约束，移动与强制转向保持独立 | [Facing](../../packages/battle/test/core/facing.test.js) |
| [Capability](capability.md) | 当前相对基础范围可替换，独立扩展属性按基形重算有效几何与格，不修改静态资料或历史状态 | [Range](../../packages/battle/test/core/range.test.js) |
| [Capability](capability.md#offense) | 物法命中率贡献互相独立、范围固定，确定成功不抽样，低于1（含0）抽样一次并接续种子 | [Offense](../../packages/battle/test/core/offense.test.js) |

## Action、Skill 与 Effect

| 架构 | 必要结果 | 主要验收入口 |
| --- | --- | --- |
| [Action](action.md) | 持久 Action 与单轮 Execution 独立；冷却、准备、登记后同步启动、取消与释放依当前资格结算，旧执行不影响新轮；PERIOD 接续冷却比例，DELTA 保留本地余量且允许零速暂停。冷却转交接续本地余量并保留目标周期和速率 | [Action](../../packages/battle/test/core/action.test.js) |
| [Skill](skill.md) | 请求与实际支付分离，开场占位、取消与完成资格复查；资源门槛、SP 回复及激活生命周期独立，显式自然回复相位重置不改余额，TIME／AMMO／INFINITE 保有各自预算，弹药报告区分名义消耗与实扣（含免耗） | [Skill](../../packages/battle/test/core/skill.test.js) |
| [Skill 接续](skill.md#接续-time-激活) | 同 Card 换身后用新 Activation 接续已付费 TIME 技能，保存周期相位及剩余时间，旧效果清理，手停与到期后的返程按普通入场处理 | [Skill resume](../../packages/battle/test/core/skill-resume.test.js) |
| [Effect](effect.md) | 安装、保留意图、生效、到期与完整结束；DEFAULT 原位调强仅协调所属分区，竞争和合并保留正确实例及时间预算；清洗按当前强度先弱后强，尊重耐久和精确保留身份 | [Effect](../../packages/battle/test/core/effect.test.js) |
| [STACK](effect.md#重复施加与叠层) | 开场直接取得初始层数，重复施加按保留组策略合并一次，区分实际与有效上限、手动消耗和到期衰减 | [Effect](../../packages/battle/test/core/effect.test.js) |
| [Effect](effect.md#同宿主开始通知) | 独立输入同步开始、合并及组件边界、监听资格和候选重读、重入期间的竞争与精确终止 | [开始通知](../../packages/battle/test/core/effect-started.test.js) |
| [Effect](effect.md) | 组合身份、宿主准入、生效限制及动态扣时正交；组件随父结束，竞争与候选重读正确 | [Effect 干预](../../packages/battle/test/core/effect-interactions.test.js) |
| [Effect](effect.md) | 标准免疫、反制与净化依据机制身份，区分子项停用、根拒装／清除与瞬时净化 | [标准干预](../../packages/battle/test/core/effects/interventions.test.js) |
| [Effect](effect.md) | 异常干预区分机制身份，覆盖仅 raw 隐匿 Anti、停顿 DEFAULT 竞争及标准有效身份查询 | [异常免疫](../../packages/battle/test/core/effects/abnormal-immunity.test.js) |
| [Effect](effect.md)、[Blocking](blocking.md) | 普通与强制缴械的无敌和干预差异、自缚的移动与转向限制、禁挡的双端关系解除、放逐的在场身份及组合免疫 | [缴械与自缚](../../packages/battle/test/core/effects/force-disarm-and-self-bind.test.js)、[禁挡与放逐](../../packages/battle/test/core/effects/block-free-and-isolate.test.js) |
| [Effect](effect.md) | 普通与专属抵抗聚合、实际层数及下限换算，普通周期与期限共同变速并保留到期帧触发，普通抵抗 acquired 与 Effect started 时序 | [抵抗](../../packages/battle/test/core/effects/resistance.test.js) |
| [Effect](effect.md) | 零期限可抵抗输入及同源停顿候补可观察，开始阶段反制眩晕保留行动与阻挡；迟钝按来源续层，四域取强并回落，自身排除迟钝但可抵抗；标准控制按各自许可和身份作用于行动、技能、移动、阻挡；可选控制抑制同步启停且保留实例与期限，两套寒冷转换及派生历史独立、跨来源精确清除 Holder、直冻与 Holder 共用减抗 | [控制](../../packages/battle/test/core/effects/control.test.js) |
| [Effect](effect.md) | 冻结专属抗性覆盖三种冻结身份，配对 Holder 分别随各自寒冷父项的时钟结束 | [寒冷抗性](../../packages/battle/test/core/effects/cold-resistance.test.js) |
| [Effect](effect.md) | 沉睡的组合受选、接收、阻挡与局部豁免；浮空／地缚有效旗标存在期竞争，低优先普通贡献／Definition 默认恢复、实际胜出限制和查询、地缚边沿解除及 raw 浮空禁移独立 | [沉睡](../../packages/battle/test/core/effects/sleep.test.js)、[浮空](../../packages/battle/test/core/effects/levitate.test.js) |
| [Effect](effect.md)、[Navigation](navigation.md) | 恐惧／诱导按实际资格接管路线，来源、到期与旧路线恢复 | [诱导移动](../../packages/battle/test/core/effects/induced-movement.test.js) |
| [Elemental](elemental.md) | 麻痹共享层、限额与逐层溢出，仅已生效的竞争赢家参与保层抽样、独立掉层时钟、震颤上升沿与成功触发通知 | [麻痹](../../packages/battle/test/core/effects/paralysis.test.js) |
| [Action](action.md)、[Elemental](elemental.md#麻痹层与独立震颤) | 释放前新增麻痹可拒绝本次释放，豁免与仅震颤免疫分流，两秒按执行计时，提前清除控制后沿用原冷却 | [释放与麻痹](../../packages/battle/test/content/actions/paralysis.test.js) |
| [Effect](effect.md) | 标准保护的取消、减免、吸收、概率与有效输出顺序；庇护原位换位保留 Receiving 登记顺序；分类型脆弱及固定抵减竞争／权限、来源法术增幅与接收阶段分离、公共单次抵挡成功消费；持续不死多来源及 HP／债务保底而不拦显式离场 | [保护](../../packages/battle/test/core/effects/protection.test.js) |
| [Effect](effect.md#标准属性效果) | 虚弱、三类鼓舞、轻量化、两类精力充沛、四类目标侧属性偷取及标准自然 SP 加值各自竞争，鼓舞标记独立于准入 | [属性效果](../../packages/battle/test/core/effects/attribute.test.js) |
| [Effect](effect.md#标准弹药免耗) | 标准免耗按当前 `groupPriority` 选胜，返回胜者配置概率，禁用胜者不改选弱者 | [弹药免耗](../../packages/battle/test/core/effects/skill.test.js) |
| [Effect](effect.md) | 坚忍的生命采样与独立属性绑定及乘区；起飞的层级与阻挡变化 | [坚忍](../../packages/battle/test/core/effects/berserk.test.js)、[起飞](../../packages/battle/test/core/effects/liftoff.test.js) |

## Battlefield、空间与调度

| 架构 | 必要结果 | 主要验收入口 |
| --- | --- | --- |
| [Geometry](geometry.md) | 连续位置与离散格的转换；范围并集、格归属、相切、原始格群分盒及方盒／圆扩展、凸包与切角静态相交、形状扫掠的几何语义 | [坐标](../../packages/battle/test/core/geometry/coordinate.test.js)、[范围](../../packages/battle/test/core/geometry/range.test.js)、[凸区域](../../packages/battle/test/core/geometry/convex.test.js)、[扫掠](../../packages/battle/test/core/geometry/sweep.test.js) |
| [Battlefield](battlefield.md)、[Spatial](spatial.md) | 地块、身体、占用和碰撞箱独立；批次更新与有效空间事实一致；导航覆盖可独立撤销 | [Battlefield](../../packages/battle/test/core/battlefield.test.js) |
| [Targeting](targeting.md) | HP／EP 资格与空间、层级、受选类别正交，查询读取当前状态，不执行接收业务 | [目标资格](../../packages/battle/test/core/targeting/eligibility.test.js) |
| [Targeting](targeting.md) | 限制豁免只匹配有效规则，隐匿和阵营及嘲讽保持各自语义；目标侧隐匿免疫同时压制隐匿与迷彩，保留期限及独立限制 | [Targetable](../../packages/battle/test/core/targeting/targetable.test.js) |
| [Presence](presence.md) | 组合变更按首尾状态发布出现、消失或显式换位，普通坐标写入不触发换位。消失通知先于解除阻挡和取消行动，保留独立生命周期和部署 | [Presence](../../packages/battle/test/core/presence.test.js) |
| [Blocking](blocking.md) | 双端关系唯一身份、当前资格、容量尾部裁撤及批量解除；偏移与关系独立 | [Blocking](../../packages/battle/test/core/blocking.test.js) |
| [Navigation](navigation.md) | Main、Alternative、Override 的执行权、等待、采样和独立出口，重入接续当前路线 | [Route](../../packages/battle/test/core/navigation/route.test.js) |
| [Navigation](navigation.md) | 当前导航代价与几何路程区别；自主移动保留实际速度、避障和碰撞政策 | [Distance](../../packages/battle/test/core/navigation/distance.test.js)、[Locomotion](../../packages/battle/test/core/navigation/locomotion.test.js)、[Avoidance](../../packages/battle/test/core/navigation/avoidance.test.js)、[Speed](../../packages/battle/test/core/navigation/speed.test.js) |
| [Navigation](navigation.md) | 推拉采样、运动轨迹、摩擦、阻挡脱离、失衡结束通知与重入 | [强制位移](../../packages/battle/test/core/navigation/unbalance.test.js) |
| [Schedule](schedule.md) | 波次、片段和 Branch 时基独立，抽选接续 RNG，等待登记早于入场并按真实结束释放 | [Schedule](../../packages/battle/test/core/schedule.test.js) |
| [LifePoints](life-points.md)、[Statistics](statistics.md) | 生命点保护、离场归因、统计计数与等待资格独立 | [LifePoints](../../packages/battle/test/core/life-points.test.js)、[Statistics](../../packages/battle/test/core/statistics.test.js) |

## Deployment、Projectile 与 Terrain

| 架构 | 必要结果 | 主要验收入口 |
| --- | --- | --- |
| [账户初始化](deployment.md#开场与推进) | 拒绝空账户列表、空 ID 和重复 ID。首个编队效果可见所有开场牌，地形效果先安装，顶层预置先入场。正式部署的初始化快照和两级入场均可读归属，账户预置及继承归属的无卡召唤物入场即有归属，顶层预置与采样不互认同属 | [多账户](../../packages/battle/test/core/multi-deployment.test.js)、[类型](../../packages/battle/test/core/types.test.js) |
| [账户资源与时序](deployment.md#开场与推进) | 甲满位不阻止乙的同名 UNIQUE 卡部署，仍禁止抢占同格。死亡延迟只归还本方额度，重部署后旧 Unit Ref 仍能查回原卡。甲推进时给乙加牌，新牌当轮不推进。乙的 Card Tick 看到甲自然回费前的余额 | [多账户](../../packages/battle/test/core/multi-deployment.test.js) |
| [Card 初始化与场下查询](deployment.md#场下有效属性) | 新牌登记后通知、完整初始化快照与一次性消费、登记和入场顺序、同步离场、采样隔离及零值与缺失能力 | [Deployment](../../packages/battle/test/core/deployment.test.js) |
| [Deployment](deployment.md) | Card／Unit 身份、完整牌序与三种选卡资格、多来源隐藏、出牌限制与单位落格的分工、有卡与无卡重部署、费用与占位、生命和技力接续、退出清理和通过撤退资格后的专属业务接管。部署类型筛选独立于手撤且区分 NONE 与无能力 | [Deployment](../../packages/battle/test/core/deployment.test.js) |
| [卡牌投放行为](deployment.md#卡牌投放行为) | 手动行为成对选胜和撤销、逐命令重判、无实体使用与 Draw、可组合创建及特殊移动隔离。地格按存在合法方向收录，Web 只允许当前合法方向 | [Deployment](../../packages/battle/test/core/deployment.test.js)、[Web 交互](../../apps/sandbox/test/sandbox.test.mjs) |
| [Occupancy](occupancy.md) | 配对发布与通知一致，旧配对结束不能清除新配对 | [Occupancy](../../packages/battle/test/core/occupancy.test.js) |
| [Projectile](projectile.md) | 弹道登记、固定阶段候选、消除及结束身份，回调重入不会重复推进或结束 | [Projectile](../../packages/battle/test/core/projectile.test.js) |
| [Terrain](terrain.md) | 地格接触与业务周期独立，活性源石被覆盖时期限继续、周期暂停，地图和地形状态变更清理实际作用。CLEARED 后精确接触重连，净化不重连 | [Terrain](../../packages/battle/test/content/terrain.test.js) |

## Hook 与伤害治疗的回归语义

| 架构 | 必要结果 | 主要验收入口 |
| --- | --- | --- |
| [Resource](resource.md) | 请求构造仅补确定的数值默认，保留显式身份、攻击命中上下文及处置政策 | [HP Request](../../packages/battle/test/core/resource/request.test.js) |
| [Resource](resource.md) | Formula、Output、Apply 独立接续 State 和原 Request，阶段失效保留已发生业务。HP 物法穿透在双方公式 Hook 后读取有效公式来源，并入单笔加算；空公式来源与单纯排除 Hook 不同，真实输出与击杀归属不变。弱点在 Output 前按防抗后金额择优，平手保留请求类型，只结算一次 | [Formula / Output](../../packages/battle/test/core/resource/calculation.test.js) |
| [Resource](resource.md#固定-request-与当前工作值) | 伤害的 Basis 保留最终类型和防抗前威力；公式金额、接收初值各归所属阶段。应用只依赖 Prepared，派发前校验初值和伤害威力，首个接收 Hook 读取初值，数值固定与取消权限分别结算 | [Formula / Output](../../packages/battle/test/core/resource/calculation.test.js) · [Apply](../../packages/battle/test/core/resource/application.test.js) |
| [Resource](resource.md) | 接收资格与豁免，目标接收和来源结算的分轮改量、取消与复检，HP 调整共享方向结算。提交报告不追溯改写，Applied／Completed 与死亡归属保持顺序 | [Apply](../../packages/battle/test/core/resource/application.test.js) |
| [Resource](resource.md#攻击命中快照) | 攻击快照失手在准入后、HIT 回复与闪避前取消，独立原因权限、常规接收派发及来源离场后快照有效；BUFF 和独立输出不因此取消 | [Apply](../../packages/battle/test/core/resource/application.test.js) |
| [Vitality](vitality.md) | 生命债务、自然回复、生命保护和当前容量，资源写入与真正死亡相区分 | [Vitality](../../packages/battle/test/core/vitality.test.js) |
| [Elemental](elemental.md) | 五型 EP 独立损失与恢复；爆发事件及唯一恢复周期分离，同步重入和离场不覆盖新轮，根寿命独立于恢复预算 | [Elemental](../../packages/battle/test/core/elemental.test.js) |
| [Elemental](elemental.md) | 标准爆发实际输出、永久及独立产物、固定步长周期与寿命变速、行动计数 | [标准爆发](../../packages/battle/test/core/effects/elemental.test.js) |

## Event 的回归语义

[Event](event.md) 按发生顺序核对身份、当时值和业务边界。具体投影由 Web 验收。

| 必要结果 | 验收入口 |
| --- | --- |
| 成功零变化与取消按资源类型区分。同 Tick 爆发、换位、死亡后仍能按 Ref 还原各次位置。Content 与 Core 保持追加顺序，同名 Key 不混用，新 Tick 清空输出。 | [Event](../../packages/battle/test/core/event.test.js)、[类型约束](../../packages/battle/test/core/types.test.js) |
| 同 Tick 消失再出现保留两次位置，出口以 `UNIT_REMOVED` 和 `EXIT` 表达。 | [Route](../../packages/battle/test/core/navigation/route.test.js) |
| 单位与弹道同 Tick 注销后，发射、接触和结束仍能按同一弹道配对并保留各自坐标。致死命中能恢复飞行敌人的角色、平台占格、部署方向和水平朝向。 | [Web 投影](../../packages/web/test/projection.test.mjs) |
| 攻击开始、释放和结束指向同一执行，释放保留触发序号。同宿主连续激活按各自 ActivationRef 区分。 | [Action](../../packages/battle/test/core/action.test.js)、[Skill](../../packages/battle/test/core/skill.test.js) |
| 公共配方区分直接接触与弹道。同轮攻击和治疗分别落在实际目标上。跳转至双击之间，后续接触仍取第二组特效。 | [Web 命中绑定](../../packages/web/test/fx-bindings.test.mjs) |
| 敌人按本轮行动、攻击变体与模式播放。碎骨切近战、大剑手续击、投石机投后换形、猎狗拉伸与食人花持续消化分别验证这些选择。 | [敌人动作投影](../../packages/web/test/spine-projection.test.mjs) |
| 同会话续击省略起手，主段在实际切入时重新采样。攻击按起手时的模式和实际分支播放，待机按当前模式恢复。瞄准跟随本次释放收尾，连续会话的单轮收尾可被续击覆盖。 | [连续攻击](../../packages/battle/test/content/actions/session.test.js)、[分段计时](../../packages/battle/test/content/actions/timed.test.js)、[Spine](../../packages/web/test/spine-projection.test.mjs) |
| 屏障吸收按 BarrierEffect Ref 与本次吸收量核对。泥岩护盾按专属 Key 核对层数变化，旧版本仍能查询当时有效层数。 | [Protection](../../packages/battle/test/core/effects/protection.test.js)、[泥岩](../../packages/battle/test/content/operators/defender/juggernaut/mudrock.test.js) |

[回环射手](../../packages/battle/test/content/operators/sniper/loopshooter/loopshooter.test.js)覆盖去程命中、返程重新指向宿主、消除只结束和同 Tick 发射与注销。[弹道](../../packages/battle/test/core/projectile.test.js)覆盖入场同步注销和结束回调写入最终位置。

## Content 公共契约与接入

这里只登记公共装配与复用的架构契约；单个干员、敌人、装置的业务验收由具体内容及其文档负责。

| 架构 | 必要结果 | 主要验收入口 |
| --- | --- | --- |
| [Data](data.md) | 养成与选中技能、天赋及模组按原表解析，入口拒绝未支持配置 | [干员参数](../../packages/battle/test/content/operators/parameters.test.js) |
| [Data](data.md) | 敌人继承与关卡覆盖规范化 | [敌人参数](../../packages/battle/test/content/enemies/parameters.test.js) |
| [敌人装配](../content/enemies/README.md) | 出兵保留变体身份，普通步行、接战、行动切换与恢复行进 | [步行敌人](../../packages/battle/test/content/enemies.test.js) |
| [编队与部署历史](deployment.md#部署历史) | 交错部署不改变另一方截云的首次判定或耀骑士临光的接力。四岁授予、焰尾返费、可露希尔负费下限和缪尔赛思供体只取本账户。双凛御银灰各自排序换费，一方结束 S3 后另一方仍响应入场 | [干员用例](../../packages/battle/test/content/operators/) |
| [内容构建](build.md) | 按需加载的关卡、干员与编队效果能共同开局，关卡覆写引入的派生敌人可实际生成 | [生成包接入](../../packages/battle/test/content/level/create.test.js) |
| [Level](level.md)、[Data](data.md) | 关卡装配独立于编队、原表预置及波次解析绑定实际内容 | [关卡](../../packages/battle/test/content/level/create.test.js)、[预置](../../packages/battle/test/content/level/predefined.test.js)、[路线调度](../../packages/battle/test/content/level/route-schedule.test.js) |
| [公共配方](../content/common/README.md) | 时间轴与中立定时推进、普通攻击释放及多段输出、登记后一次命中采样与拒启、共享冷却、弹药名义计数与同步命中后免耗抽样 | [Timeline](../../packages/battle/test/content/actions/timeline.test.js)、[Timed](../../packages/battle/test/content/actions/timed.test.js)、[Attack](../../packages/battle/test/content/actions/attack.test.js)、[攻击时序](../../packages/battle/test/content/actions/attack-timing.test.js)、[攻击会话](../../packages/battle/test/content/actions/session.test.js)、[Ammo](../../packages/battle/test/content/actions/ammo.test.js) |
| [公共配方](../content/common/README.md)、[Skill](skill.md) | 未支付开场同步取消并禁止常规攻击，结束解锁，不派发攻击释放 | [Startup](../../packages/battle/test/content/actions/startup.test.js) |
| [公共配方](../content/common/README.md)、[Skill](skill.md) | 机会驱动替代攻击在实际攻击准备中激活，未启动执行时清理该轮激活 | [Replacement](../../packages/battle/test/content/actions/replacement.test.js) |
| [公共配方](../content/common/README.md) | 入场型光环在启用与目标入场时判断资格，子效果随所属作用域清理；CLEARED 仅重连被清洗目标 | [Aura](../../packages/battle/test/content/common/aura.test.js) |
| [Effect](effect.md#8-aura-的支持边界) | 接触成立独立于子效果拒装及普通提前结束；CLEARED、退出与重新进入恢复安装机会，同步启停不发布旧名单 | [Aura](../../packages/battle/test/content/common/aura.test.js) |
| [公共配方](../content/common/README.md)、[Targeting](targeting.md) | 公共战术选敌与仇恨、存在性查询、阻挡优先和无重复补齐 | [Content 选敌](../../packages/battle/test/content/common/targeting.test.js) |
| [公共配方](../content/common/README.md)、[Projectile](projectile.md) | 追踪、缩放飞行寿命优先于位移、到达与普通停止输出，普通弹道结束后不重复命中、保留在途攻击轮命中样本 | [Content 弹道](../../packages/battle/test/content/projectiles/) |
| [Content](content.md) | 编队使用已装配 Definition，已支持身份及技能、模组配置可实际部署或构造，未支持选择被拒绝 | [Roster 冒烟](../../packages/battle/test/content/operators/roster.test.js) |
