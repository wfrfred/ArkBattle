# 语义验收

先在领域架构文档确认需要保障的结果，再选择能区分正确与错误行为的已有场景。下表的结果链接直接指向代表用例。一个场景可同时验证相关结果，共享契约用一个入口代表。能力约束、身份、资源不变量和可观察时序各有明确的保留理由。

用公开构造和领域操作建立场景。纯算法直接接收合法输入。改动已有语义时先更新对应代表。暂缓机制和原生待查项见 [Tactical 语义](tactical-semantics.md) 和 [原生研究](../research/00-INDEX.md)。运行方法见[测试说明](../../test/README.md)。

## 类型不变量

[集中类型检查](../../test/core/types.test.js)编译以下独立场景。同一 Capability 前提以一个代表检查，不按查询、写回或通知的函数数量扩充。

| 架构条款 | 验收结果与代表场景 |
| --- | --- |
| [Action · 3. Definition、Action 与 Execution](action.md#3-definitionaction-与-execution)、[Skill · 1. 单槽聚合、Definition 与两种身份](skill.md#1-单槽聚合definition-与两种身份) | [Content 将 Action 和 Skill 分别装配到具体宿主。两个 Definition 各自拒绝缺能力的宿主，回调通过宿主 Ref、单轮 self 和持久 Ref 读取各自的精确类型。](../../test/core/types.test.js#L48) |
| [Skill · 5. 发动与完整结束](skill.md#5-发动与完整结束) | [Trigger 四种合法策略，不接受独立调度补丁或未知策略](../../test/core/types.test.js#L528) |
| [Capability · 初始化与装配](capability.md#初始化与装配)、[Schedule · 从 Spawn 到 Unit](schedule.md#从-spawn-到-unit)、[Deployment · 静态内容与 Card](deployment.md#静态内容与-card) | [同一 Unit 构造由 Definition 推导必需 Initial。接受已知备用输入，但不给结果增加能力，仍校验备用输入值。Spawn 只接受可提供的 Initial（包括 Locomotion.mode）。](../../test/core/types.test.js#L99)<br>[Card 拒绝含 Locomotion／Route 的 Deployable 蓝图，不增加 Initial。](../../test/core/types.test.js#L393) [不同 Unit 的开场输入可逐项加入异构数组，加入前仍校验各自必需的 Initial。](../../test/core/types.test.js#L409) |
| [接口约定 · 查询与候选](api-conventions.md#查询与候选)、[Targeting · 标准资格](targeting.md#标准资格)、[Skill · 1. 单槽聚合、Definition 与两种身份](skill.md#1-单槽聚合definition-与两种身份) | [以 Vitality 的存活查询代表能力前提。普通布尔筛选不建立能力证明，治疗候选和显式 SP 守卫保留输入的 Action 能力。](../../test/core/types.test.js#L118) |
| [接口约定 · 5.1 Unit 完整操作与批量变更](api-conventions.md#51-unit-完整操作与批量变更)、[Capability · Classification](capability.md#classification) | [组合 Change 要求两项能力并保留输入精度，带正确守卫的 optional 可用于未装配该能力的 Unit。](../../test/core/types.test.js#L135)<br>[明确类别的判断保留既有能力，动态类别和职业匹配的失败分支不排除有效类型。职业配置拒绝不相配的子职业。](../../test/core/types.test.js#L148) |
| [接口约定 · 统一 Typed Ref 与类型恢复](api-conventions.md#统一-typed-ref-与类型恢复)、[Action · 4. 异构容器与两种引用身份](action.md#4-异构容器与两种引用身份)、[Skill · 引用、查询与写回](skill.md#引用查询与写回) | [数字地址不能伪造 Ref。Action 持久身份和执行身份分别读取各自的状态，精确执行 Ref 写回时必须符合自己的私有状态类型；普通取消引用可定位该轮次。](../../test/core/types.test.js#L165)<br>[Skill 发动使用持久 Ref，返回的 Activation Ref 只定位并读取本轮。两种精确 Ref 各自保留私有类型，手工发动参数同时提供门槛和支付额。](../../test/core/types.test.js#L188) |
| [Action · 5. Capability 与冷却](action.md#5-capability-与冷却)、[Skill · 4. Restriction、程序与 Hook](skill.md#4-restriction程序与-hook) | [攻击模板必须显式声明输出及施加方式。普通攻击模板的 timing 保留私有状态，冷却 Change 仅接收静态修正。回复限制不能充当发动豁免。](../../test/core/types.test.js#L201) |
| [Effect · 2. Definition、实例与泛型](effect.md#2-definition实例与泛型)、[接口约定 · 6. Effect self 的身份与宿主约束](api-conventions.md#6-effect-self-的身份与宿主约束) | [叠层回调保留私有状态、宿主与层数类型。合并结果保留宿主和叠层身份，可作为基础 Effect Ref 使用，但不能借本次传入的 Definition 恢复旧私有状态；精确 Definition 查询可恢复该状态。](../../test/core/types.test.js#L228) |
| [Projectile · 4. 创建、查询与内容更新](projectile.md#4-创建查询与内容更新)、[Projectile · 移除与消除](projectile.md#移除与消除) | [Projectile 创建必须装配回调声明的 Trait，普通弹道不暴露该字段。创建后的精确 Ref 保留 Definition 的消除资格，普通 Ref 不允许以消除原因移除。](../../test/core/types.test.js#L255) |
| [Hook · 类型化键与集合](hook.md#类型化键与集合)、[Capability · 资格限制](capability.md#资格限制)、[接口约定 · 5.2 Unit 登记变更工厂](api-conventions.md#52-unit-登记变更工厂)、[Vitality · HP 减少提交前后](vitality.md#hp-减少提交前后) | [Hook Key 决定载荷、可改工作值与所需宿主。提交后通知不能改已提交的生命报告。接收限制只有对应阶段可用，Elemental 的伤害限制不能用作治疗限制。](../../test/core/types.test.js#L282) |
| [Resource · 请求分类](resource.md#请求分类)、[Resource · 接收工作值、数值固定与取消](resource.md#接收工作值数值固定与取消)、[Resource · 生命状态、通知与离场](resource.md#生命状态通知与离场) | [被固定和取消的工作值无法恢复，已有的取消原因不能改写。取消使用本次权限和所属领域的原因集。每笔伤害显式声明攻击方式与归属，离场请求也明确死亡归属，提交报告不提前暴露击杀结果。](../../test/core/types.test.js#L304) |
| [Deployment · 静态内容与 Card](deployment.md#静态内容与-card)、[Effect · 2. Definition、实例与泛型](effect.md#2-definition实例与泛型)、[接口约定 · 统一 Typed Ref 与类型恢复](api-conventions.md#统一-typed-ref-与类型恢复) | [精确 Card Ref 恢复私有状态及策略，Unit 与 Card 的联合 Ref 保留两种精确读取结果。Unit 和 Card Ref 都能作为依赖目标，持久 Action 无独立 Lifetime，Card 的 never 结束参数拒绝显式结束。普通查询按策略收窄，只有 QUEUED 能入队。不同私有状态的 Card 与无宿主 Effect 可逐项加入同场异构数组，加入前拒绝 Definition 回调与初始化状态错配。Card Effect 回调持有准确宿主类型，拒绝错误宿主。](../../test/core/types.test.js#L339) |

## 通用数据与算法

| 架构条款 | 验收结果与代表场景 |
| --- | --- |
| [接口约定 · 查询与候选](api-conventions.md#查询与候选) | [排序和 TopK 同分保留候选原序，TopK 扫描全体，输入顺序不变](../../test/common/order.test.js#L6)<br>[惰性筛选保持源顺序，重复遍历及并行迭代各自持有游标](../../test/common/query.test.js#L6)<br>[展开遵守内外层顺序，有限消费提前停止并关闭源迭代器](../../test/common/query.test.js#L26)<br>[替换不改登记位置，删除保持其余顺序，历史候选固定在原版本](../../test/common/store.test.js#L9) |
| [接口约定 · 持久化集合](api-conventions.md#持久化集合) | [原生和平行数组的对象身份、空值、顺序和旧版本](../../test/common/persistent-map.test.js#L10)<br>[Radix 的键值边界、随机历史分叉与长期槽位更替](../../test/common/radix.test.js#L16)<br>[三个 Store 后端共用键校验、无变化身份与惰性查询契约](../../test/common/store.test.js#L26) |
| [Attribute](attribute.md) | [四项修正依公式组合，乘区下限为零，结果保留小数](../../test/common/modifier.test.js#L6) |
| [Capability · 属性与贡献](capability.md#属性与贡献) | [独立来源叠加，同组只采用最高优先级，同级由明确的登记 ID 决胜](../../test/common/contribution.test.js#L6)<br>[零项／单项直接保留原登记数组，仍不执行动态载荷](../../test/common/contribution.test.js#L15) |
| [函数式内核 · 查询与局部计算](functional-core.md#查询与局部计算) | [同种子重放结果与推进状态一致，有效抽样不放回，空抽样不消耗随机数](../../test/common/rng.test.js#L6) |
| [Geometry · 通用二维向量](geometry.md#通用二维向量) | [欧氏限长保留位移方向，已有长度未超限时维持原位移](../../test/common/vector.test.js#L6) |
| [Geometry · 坐标语义与转换](geometry.md#坐标语义与转换) | [正负半整数均取最近偶数，为坐标与需要该规则的消费者集中验证舍入](../../test/common/math.test.js#L6)<br>[格心换轴、连续位置中点取偶、四向偏移旋转保持各自几何语义](../../test/core/geometry/coordinate.test.js#L6) |
| [接口约定 · 5. 数值输入、查询与字段写回](api-conventions.md#5-数值输入查询与字段写回) | [字段改写建立新版本并共享未修改的兄弟引用，相同值保留旧引用](../../test/core/common/object.test.js#L6) |
| [Geometry · Shape 与 Range](geometry.md#shape-与-range) | [轴对齐胶囊按中线与圆帽判断，点和其他形状与边界相切均可命中](../../test/core/geometry/range.test.js#L21)<br>[离散格形状按指定方向映射到连续世界原点，多个分离格形成范围并集](../../test/core/geometry/range.test.js#L38)<br>[零半长和零半径分别使胶囊退化为圆、线段及点，仍按实际边界扫掠](../../test/core/geometry/sweep.test.js#L46) |
| [Capability · Range](capability.md#range) | [默认与当前相对范围独立，修改一个单位不影响其他单位及历史状态，四向旋转只在查询时进行，显式恢复和空范围成立；输入必须是整数坐标对](../../test/core/range.test.js) · [Definition 与已装配能力的精确类型](../../test/core/types.test.js) |
| [Range 的内容消费者](targeting.md) | [普通选敌读取当前范围且不重新选择已锁定目标](../../test/content/operators/guard/dreadnought/melantha.test.js)<br>[技能模式切换改变当前范围，云迹起飞／降落含过渡模式](../../test/content/operators/specialist/skyranger/cloudtrail.test.js)<br>[S2 光环独立于普通攻击选敌而读取当前范围](../../test/content/operators/caster/mystic-caster/indigo.test.js)<br>[独立范围不覆盖单位范围](../../test/content/operators/defender/juggernaut/mudrock.test.js) · [波登可固定模组范围与当前范围分开](../../test/content/operators/supporter/decel-binder/podenco.test.js)<br>[部署预览及当前范围投影](../../web/test/web.test.mjs) |
| [Geometry · 几何计算](geometry.md#几何计算) | [圆与矩形相切命中，矩形角外点按实际圆距排除](../../test/core/geometry/range.test.js#L7)<br>[同类圆或盒返回首次接触比例，相切与略微分离分别得到接触与无接触](../../test/core/geometry/sweep.test.js#L16)<br>[圆对盒扫掠使用圆角而非扩大的直角盒，并应用双方自己的局部偏移](../../test/core/geometry/sweep.test.js#L23)<br>[静止分离无接触，起点相切为零，终点才接触为一](../../test/core/geometry/sweep.test.js#L29)<br>[胶囊相对圆和垂直轴胶囊按实形与偏移得到不同方向的首次接触比例](../../test/core/geometry/sweep.test.js#L36)<br>[胶囊扫掠盒角使用圆角首次接触，物理分支提供斜向与相切法线](../../test/core/geometry/sweep.test.js#L55)<br>[盒撞物理地块时公开首接触时间及向外盒面法线](../../test/core/geometry/sweep.test.js#L79) |

## Unit、Change、Hook 与 Lifetime

| 架构条款 | 验收结果与代表场景 |
| --- | --- |
| [Capability · 初始化与装配](capability.md#初始化与装配)、[接口约定 · 统一 Typed Ref 与类型恢复](api-conventions.md#统一-typed-ref-与类型恢复) | [互斥阻挡角色拒绝装配，无该能力的额外已知 Initial 不创建能力，入场 Effect 附在已登记 Unit](../../test/core/unit.test.js#L18)<br>[开场和后续单位共用身份分配，未登记时不可查，同一实例跨版本可用原 Ref 作 Map 键，同 ID 的另一分支无法读取或结束它](../../test/core/unit.test.js#L74) |
| [Capability · 资格限制](capability.md#资格限制) | [各限制列表只拒绝自身重复 ID，同名跨能力独立，运行替换只改所属列表](../../test/core/unit.test.js#L46) |
| [Resource · 直接致死的调用者组合](resource.md#直接致死的调用者组合) | [伤害和直接致死先通知击杀方再清受害者依赖，沿用首份 Departure，调用者组合直接致死也只奖励一次](../../test/core/unit.test.js#L104) |
| [接口约定 · 5.1 Unit 完整操作与批量变更](api-conventions.md#51-unit-完整操作与批量变更) | [组合依序读取先前结果并一次发布最终值，嵌套结算先完成，最终回原值仍执行前项已登记的结算](../../test/core/change.test.js#L10) |
| [Capability · Classification](capability.md#classification) | [类别与 Side 独立，敌对关系取决于恰有一方为 ENEMY](../../test/core/classification.test.js#L24)<br>[战斗标签与组织标签各按类别提供，缺少对应字段时匹配失败](../../test/core/classification.test.js#L65)<br>[按请求考虑额外职业，召唤复用子职业而没有常规职业，等级只匹配 ENEMY](../../test/core/classification.test.js#L111) |
| [Attribute](attribute.md#attribute) | [底值按定义边界规范化，修改后数值再按当前范围限幅](../../test/core/attribute.test.js#L7)<br>[后写替换整个区间，未提供一侧恢复该默认边界，清范围与移除数值来源彼此独立](../../test/core/attribute.test.js#L27)<br>[只求值竞争胜出的动态来源，每次读取调用者当前事实](../../test/core/attribute.test.js#L44) |
| [Hook · 类型化键与集合](hook.md#类型化键与集合) | [同名 Hook Key 仍按对象身份区分，替换同 ID 保留顺序和旧版本](../../test/core/hook.test.js#L13) |
| [Hook · 派发与生命周期](hook.md#派发与生命周期) | [本轮固定候选及优先级，删除跳过、替换读最新、平级稳定，嵌套独立采样](../../test/core/hook.test.js#L26)<br>[全局 entered 在单位登记后施加规则，本地 entered 读到实际已落地的外部效果](../../test/core/hook.test.js#L83)<br>[全局 entered 同步结束宿主时，剩余全局及本地入场程序都停止](../../test/core/hook.test.js#L125)<br>[removing 已发布 ENDING 并先于依赖收尾，removed 使用注销前最新登记和原历史载荷，本地结束后全局才通知](../../test/core/hook.test.js#L151)<br>[Skill 和 Burst 的结束通知仍能在宿主 ENDING 时读取已清空的激活和爆发](../../test/core/lifetime.test.js#L19) |
| [Lifetime · 请求与 Prepare](lifetime.md#请求与-prepare) | [上游宿主 ENDING 时冻结间接依赖边，即使中间 Action Execution 仍是 ACTIVE](../../test/core/lifetime.test.js#L220) |
| [Lifetime · Finalize 与完成边界](lifetime.md#finalize-与完成边界) | [反向绑定拒绝闭环，依赖者以自身结束输入先完成，重复请求保留首次输入，提前解绑让 Effect 继续随宿主存活](../../test/core/lifetime.test.js#L64) |
| [Lifetime · 状态归属与关系权威](lifetime.md#状态归属与关系权威)、[Finalize 与完成边界](lifetime.md#finalize-与完成边界) | [动态绑定仍按登记序深度传播；收尾按请求接受序选择当前可完成节点](../../test/core/lifetime.test.js#L346)<br>[Prepare 重入保留首次请求顺序与原因](../../test/core/lifetime.test.js#L375)<br>[Finalize 重入在回调返回前保留节点和边，返回后重新选择最早可收尾请求](../../test/core/lifetime.test.js#L403) |
| [Lifetime · 析构后执行操作](lifetime.md#析构后执行操作) | [结算之外延后操作立即产生其业务结果](../../test/core/lifetime.test.js#L139)<br>[析构队列按登记顺序读取最新状态，嵌套析构完成而新增任务不能抢先](../../test/core/lifetime.test.js#L148) |

## Action、Skill 与 Effect

| 架构条款 | 验收结果与代表场景 |
| --- | --- |
| [Tactical · 时序差异的适用范围](tactical-semantics.md#范围与依据) | [火山开启时中断尚未出手的普攻，以独立范围和目标上限发弹，结束后恢复普攻](../../test/content/operators/caster/core-caster/eyjafjalla-actions.test.js#L70)。开技沿用 Skill 先于 Action 的顺序，弹道沿用二维单位坐标。[客户端边界](../research/cases/40-eyjafjalla.md) |
| [Action · 3. Definition、Action 与 Execution](action.md#3-definitionaction-与-execution) | [两个 Action 和 Skill 依装配顺序初始化，各自私有结果接续前一程序已提交的 BattleState](../../test/core/action.test.js#L24) |
| [Action · 5. Capability 与冷却](action.md#5-capability-与冷却) | [刷新攻速与间隔时各自按比例维持进度，FIXED 不动，公式限幅和属性范围分开](../../test/core/action.test.js#L335) |
| [Action · 6. 完整启动、写回与终止](action.md#6-完整启动写回与终止) | [拒绝保留准备期已完成的写入，结束期间仍可写该轮并保留持久状态，旧轮取消不影响新轮](../../test/core/action.test.js#L61) |
| [Action · 标记、启动限制与取消](action.md#6-完整启动写回与终止) | [筛选取消固定已有执行 Ref 顺序，每次读取最新 Definition 和宿主事实，重入不取消新执行](../../test/core/action.test.js#L139)<br>[启动 Restriction 检查 prepare 前后的实际 Definition](../../test/core/action.test.js#L201)<br>[普通攻击、储能、普通治疗和独立施放的标记](../../test/content/actions/tags.test.js) |
| [Action · 6. 完整启动、写回与终止](action.md#6-完整启动写回与终止)、[Skill · 5. 发动与完整结束](skill.md#5-发动与完整结束) | [冷却拒绝先于 Restriction，prepare 改变冷却后仍按最新资格判断](../../test/core/action.test.js#L510)<br>[本次 SP 门槛或支付不足先于 Restriction 与 accepts；足额后保持完整发动顺序](../../test/core/skill.test.js#L783) |
| [Action · 7. 调度](action.md#7-调度) | [重复自动候选的即时行动只执行一次，无释放程序不授 ACTION SP，空间消失时跳过选择](../../test/core/action.test.js#L464) |
| [Action · 8. 普通攻击、释放 Hook 与移动](action.md#8-普通攻击释放-hook-与移动) | [具体 onStart 在释放前转向一次，手动改变朝向后输出不再次转向，固定前后摇独立于攻速](../../test/content/actions/attack.test.js#L48)<br>[选敌的状态由 prepare 接续，首次事件记录主目标，输出消费同一已绑定目标序列](../../test/content/actions/attack.test.js#L84)<br>[替代行为独立目标资格、本轮目标绑定及技能先于攻击开始事件](../../test/content/actions/replacement.test.js#L78)<br>[选择为空不启动攻击，仍保留选敌程序已经消费的随机数](../../test/content/actions/attack.test.js#L115)<br>[既定治疗对象不被后来限制导致的新选择替换，纯治愈与未注册行动都汇总 NONE](../../test/content/actions/attack.test.js#L134)<br>[实际释放和结束遵守作者缩放上下界，执行占用与冷却就绪各自判断](../../test/content/actions/attack.test.js#L213)<br>[执行中改速立即影响冷却，已进入的等待保留样本，下一轮重新采样](../../test/content/actions/attack.test.js#L235)<br>[起手的等待和总预算先固定，中途改速能改变下一段采样，减速仍受原缓存截止限制](../../test/content/actions/attack.test.js#L266)<br>[释放前拦截不给 ACTION 回复，释放通知导致消失会保留回复并停止旧输出，成功攻击按序发布事实](../../test/core/action.test.js#L381) |
| [Action · 6. 启动资格](action.md#6-完整启动写回与终止)、[Skill · 5. AUTO 调度](skill.md#5-发动与完整结束) | [纯 canStart 与实际前置资格一致、不执行准备](../../test/core/action.test.js#L239)<br>[CONTENT 不参与常规自动发动，回复、推进和显式启动保留](../../test/core/skill.test.js#L326) |
| [Action · 8. 替代型攻击](action.md#8-普通攻击释放-hook-与移动) | [真实攻击机会同 Tick 续轮、独立目标资格、攻击与技能限制、充能及阻回](../../test/content/actions/replacement.test.js)<br>[支付后同步干预导致启动拒绝立即收尾、原 Ref 不影响后继、准备读取最新 Action](../../test/content/actions/replacement.test.js#L149)<br>[连续普通／强化共享会话与冷却、逐轮释放](../../test/content/operators/sniper/marksman/greythroat.test.js#L77)<br>[摆渡人三段强化目标顺序与事件](../../test/content/operators/guard/centurion/varkis.test.js#L103)<br>[点燃实际激活 cue 先于开始并选择强化动画](../../web/test/spine-projection.test.mjs) |
| [Skill · 2. SP](skill.md#2-sp) | [发动门槛和足额支付彼此独立，单次零费覆盖不改通常策略或后续启动](../../test/core/skill.test.js#L128)<br>[SP 从首个调度 Tick 推进，支付与阻回独立，满槽和阻回不追补，正速率按实时贡献推进，归零后恢复须等完整周期](../../test/core/skill.test.js#L496) |
| [Skill · 3. Duration 与弹药](skill.md#3-duration-与弹药) | [只延长当前 TIME，消失仍推进这轮，持久进度可使后续激活选 INFINITE](../../test/core/skill.test.js#L557)<br>[扣费前按当轮基础抽取弹药贡献，消费和耗尽检查分开，补弹与授予各守额度，正补弹报告已经提交的前后值。 旧行动输出期间切换激活，旧行动不扣新轮弹药，新行动才扣](../../test/core/skill.test.js#L608)<br>[弹药贡献可以在 TIME 期间登记和撤销，只改变以后取样的 AMMO 预算](../../test/core/skill.test.js#L694)<br>[释放前消费允许末弹输出；消费、释放或输出中断后仍完成原轮耗尽检查](../../test/core/skill.test.js#L729) |
| [Skill · 4. Restriction、程序与 Hook](skill.md#4-restriction程序与-hook) | [只受理声明且当前获准的主动处理器，受理可保留当前激活，内部结束独立](../../test/core/skill.test.js#L423) |
| [Skill · 5. 发动与完整结束](skill.md#5-发动与完整结束) | [拒绝不初始化不支付，支付与激活先发布，在启动通知导致暂时消失时仍可 onStart，结束只清原轮并在清槽后通知](../../test/core/skill.test.js#L19)<br>[支付通知中同步结束会保留已经支付的费用，继续旧 onStart 受重新读取后的激活资格约束](../../test/core/skill.test.js#L384)<br>[当前发动资格复用实际发动的前置判定，尊重限制身份与 accepts，重复查询不初始化、不支付或输出；宿主离场、未配置／无 SP／PASSIVE 状态遵循同一规则](../../test/core/skill.test.js#L184) · [生命周期与 SP 边界](../../test/core/skill.test.js#L274) |
| [Effect · 3. 生命周期约束](effect.md#3-生命周期约束)、[Effect · 5. 回调与同步操作](effect.md#5-回调与同步操作) | [无宿主程序与 Card 效果采用共同的安装、启停、推进和依赖结束；同组在不同宿主间独立，依赖先于根结束。](../../test/core/effect.test.js#L79) |
| [Effect · 存储与查询](effect.md#存储与查询) | [宿主成员按 Ref 身份及登记顺序查询，历史 Query 保留旧实例与成员；安装及结束中的实例保持索引可见，重入安装不受旧实例注销影响。](../../test/core/effect.test.js#L750)<br>[非 Unit 宿主、依赖及最终注销](../../test/core/effect.test.js#L809) |
| [Effect · 4. 生效状态与覆写](effect.md#4-生效状态与覆写) | [DEFAULT 保留已安装的候选，优先级及同级顺序决定参与，停用胜出者仍压制候补，移除后才切换](../../test/core/effect.test.js#L245) |
| [Effect · 独立生效资格](effect.md#4-生效状态与覆写) | [canEnable 保留启用意图、时长与 DEFAULT 竞争，协调时正确撤销和恢复输出](../../test/core/effect.test.js#L20) |
| [Effect · 重复施加与叠层](effect.md#重复施加与叠层) | [EXTEND 更新剩余量，EXTEND_TIME 累加总量与余量、已过期 DEADLINE 从当前 Tick 开始增加时间，合并不运行初始化，保留旧身份、内容及依赖关系，拒绝不兼容的政策](../../test/core/effect.test.js#L395)<br>[STACK 区分层数和有效层数，满层续时、手动消耗和到期衰减各自结算，停用保存层数但不输出；DECAY 安装和时间写回拒绝绝对期限](../../test/core/effect.test.js#L480) |
| [Effect · 来源分组](effect.md#来源分组) | [UNIQUE 按未配置、Unit Ref 或显式 null 的分区结果分别去重，不同分区函数返回同一 Ref 时匹配，来源注销后仍按安装时的采样分区匹配；拒绝重复安装不运行初始化，来源归属和显式依赖的结束分别处理](../../test/core/effect.test.js#L629)<br>[按 Card 历史来源分区时，同一 Card 的历史及新 Unit 共享来源组，不同 Card 和无卡 Unit 各自独立](../../test/core/effect.test.js#L694) |
| [Effect · 5. 回调与同步操作](effect.md#5-回调与同步操作) | [安装中续期或结束采样当前实例，零期限不短暂生效，结束读取撤销输出后的最新私有状态](../../test/core/effect.test.js#L147) |
| [Effect · 6. 时间推进](effect.md#6-时间推进) | [停用时仍扣时，只有 ACTIVE 执行业务，可手动推进和末次续期，新增实例不进本轮](../../test/core/effect.test.js#L293) |
| [Effect · 支持范围](effect.md#支持范围) | [眩晕中断 Action 并限制受影响的能力，允许独立 SP 恢复，其他同类来源仍有效时撤掉一个来源不能恢复](../../test/core/effects/control.test.js#L401)<br>[关闭父项下的 SP 回复限制可恢复回复，静默仍阻止技能发动。父项结束清理两个标准子效果](../../test/core/effects/control.test.js#L445)<br>[技能按定义豁免各来源的眩晕发动限制，静默、SP 门槛及其他能力的眩晕限制仍生效](../../test/core/effects/control.test.js#L473) |
| [Effect · 标准移动与寒冷控制](effect.md#支持范围) | [束缚仅限制自主移动，各实例独立撤销](../../test/core/effects/control.test.js#L508)<br>[停顿独立计时，共享速度贡献且与普通减速共同结算](../../test/core/effects/control.test.js#L539)<br>[寒冷配对、冻结限制及独立到期](../../test/core/effects/control.test.js#L565)<br>[重复施加刷新冻结、不同阵营的法抗处理](../../test/core/effects/control.test.js#L620)<br>[不同寒冷模式隔离、属性贡献不叠加](../../test/core/effects/control.test.js#L651)<br>[禁用及来源、宿主离场后的状态与清理](../../test/core/effects/control.test.js#L684)<br>[周期施加停顿连续覆盖且末次独立到期](../../test/core/effects/control.test.js#L719) |
| [Effect · 缴械与沉默](effect.md#支持范围) | [只中断标记的攻击行为，重叠与无敌压制、解除和重入](../../test/core/effects/control.test.js#L96)<br>[区分沉默的启动及中断标记；免疫、重叠、手动启停、新装及重入保持有效资格](../../test/core/effects/control.test.js#L201)<br>[沉默与静默的技能豁免身份独立](../../test/core/effects/control.test.js#L379) |
| [Effect · 标准伤判效果](effect.md#标准伤判效果) | [闪避独立抽样及取消许可](../../test/core/effects/protection.test.js#L64)<br>[屏障部分吸收、完全抵挡、FIXED 消耗及禁抵挡、额度更新](../../test/core/effects/protection.test.js#L104)<br>[庇护取最大、候补保持顺序，和其他伤判交互](../../test/core/effects/protection.test.js#L147) |
| [Effect · 起飞与坚忍](effect.md#起飞与坚忍) | [对地规避、阻挡切换、Layer 保留及重叠起飞不释放飞行关系](../../test/core/effects/liftoff.test.js)<br>[坚忍 7.5 Tick 周期、真实生命比例、属性竞争与来源离场](../../test/core/effects/berserk.test.js) |

## Battlefield、空间与调度

| 架构条款 | 验收结果与代表场景 |
| --- | --- |
| [Battlefield · 关键语义](battlefield.md#关键语义) | [批量交换按最终布局占格，保留旧版本和身体位置，结构写回不派发生命周期通知](../../test/core/battlefield.test.js#L18) |
| [Battlefield · 地图与地块](battlefield.md#地图与地块) | [非整数地址不能命中已有格，也不能登记占格或将覆盖误投到整数格](../../test/core/battlefield.test.js#L62) |
| [Navigation · Overlay 登记](navigation.md#overlay-登记) | [独立覆盖可以按身份撤销，有向出口和地块代价改变导航的实际路径，旧覆盖引用无法误删新限制，更新失效引用报告错误](../../test/core/battlefield.test.js#L84) |
| [Spatial · 数据归属与查询入口](spatial.md#数据归属与查询入口) | [身体原点与偏移命中体分开选中，扫掠按接触比例排列且排除消失和仍登记的 ENDING 对象](../../test/core/battlefield.test.js#L143) |
| [Blocking · 关系资格与 Restriction](blocking.md#关系资格与-restriction) | [双方有效限制、阵营、当前规则的目标层集合、目标占量及地块根格共同决定能否取得或维持阻挡，可同时保持地面和空中关系](../../test/core/blocking.test.js#L94) |
| [Blocking · 职责与调度政策](blocking.md#职责与调度政策) | [已满有效容量时跳过候选资格查询，仍维护既有关系；关系解除释放容量后恢复搜索](../../test/core/blocking.test.js#L473) |
| [Blocking · 阻挡规则与有效半径](blocking.md#阻挡规则与有效半径) | [半径贡献扩大接敌范围；撤销贡献仍保持既有远距关系，但已解除的远距目标无法重新取得](../../test/core/blocking.test.js#L178) |
| [Blocking · 已确定的操作接口](blocking.md#已确定的操作接口)、[两侧通知顺序](blocking.md#两侧通知顺序) | [同值自身切层仍清理，整批双端先释放再通知，旧关系不能解除同双方后来重建的关系；普通离场程序看到已解除的实时关系及离场入口快照](../../test/core/blocking.test.js#L293) |
| [Blocking · 主动解除阻挡的空间操作](blocking.md#主动解除阻挡的空间操作) | [后执行的自身切层或阻挡规则切换结算解除较早结算期间取得的当前关系](../../test/core/blocking.test.js#L250) |
| [Blocking · 显式关系操作与同步维护](blocking.md#显式关系操作与同步维护) | [缩容先裁最新关系，收到释放回调产生的新容量后决定是否继续裁撤](../../test/core/blocking.test.js#L203) |
| [Blocking · 两侧通知顺序](blocking.md#两侧通知顺序) | [关系通知先固定双方优先级却读取更新登记，本次搜索因回调增容可接住已有后继候选，不接住新出生单位](../../test/core/blocking.test.js#L35) |
| [Blocking · 阻挡偏移](blocking.md#阻挡偏移) | [普通近身偏移分散并独立推进，普通解除或阻挡者离场保留偏移，目标主动脱离和空间覆盖取消偏移](../../test/core/blocking.test.js#L376)；[阻挡者自定义偏移接续 RNG 状态并决定 Movement 的中间位置与最终位置](../../test/core/blocking.test.js#L437) |
| [Capability · Facing](capability.md#facing) | [实例拥有左右方向，普通转向服从当前限制，强制转向可绕过转向限制，仍不能改变 ENDING 宿主](../../test/core/facing.test.js#L13) |
| [Capability · 触发与跨领域交互](capability.md#触发与跨领域交互) | [有效自主移动按导航方向而非历史速度朝向，拒绝转向不撤回位移，纯纵向或过近目标保留原朝向](../../test/core/facing.test.js#L55) |
| [Occupancy · 已通知的业务配对](occupancy.md#已通知的业务配对) | [双槽共存且同槽排他，Pair 先向双方发布再通知，旧 Pair 先解除再通知，撤退中重建的配对留存，下一次登记继续分配不同身份，摆放方向变化不移动占格或重建 Pair](../../test/core/occupancy.test.js#L27) |
| [Presence · 发布与同步结算](presence.md#发布与同步结算) | [消失保留占格和已有寿命，先提交限制并解除阻挡，再取消 Action，恢复仅解除自己的限制](../../test/core/presence.test.js#L19) |
| [总体架构 · 战斗状态的层级](ARCHITECTURE.md#战斗状态的层级) | [初始化手牌先于机制，机制先于逐个开场 Unit，后续入场读取前序同步业务的最新状态](../../test/core/runtime.test.js#L30) |
| [函数式内核 · 正常取消与失败](functional-core.md#正常取消与失败) | [Tick 各阶段接续已发布资源，后继异常不污染输入版本，无调度计划仍可正常推进战斗](../../test/core/runtime.test.js#L118) |
| [Skill · 5. 发动与完整结束](skill.md#5-发动与完整结束) | [命令 MANUAL 检查触发类型而不抑制 AUTO 或 PASSIVE，显式发动可按程序启动 AUTO](../../test/core/runtime.test.js#L168) |
| [Schedule · 调度时间](schedule.md#调度时间) | [主线待重试操作不快进本队列，其他队列照常推进，目标出现后待重试和已到期后继继续接续](../../test/core/schedule.test.js#L91) |
| [Schedule · 从 Spawn 到 Unit](schedule.md#从-spawn-到-unit) | [波次和片段前延迟决定实际出生 Tick，出生位置和 Route 使用同一偏移样本](../../test/core/schedule.test.js#L56)<br>[出生已登记的等待在该 Unit 的 entered 立即移除自身时同步释放，允许下一波按时出生](../../test/core/schedule.test.js#L302) |
| [Schedule · Branch 抽选与同步重入](schedule.md#branch-抽选与同步重入) | [已抽中的 Branch 操作可保留到过期后，使用实际出现的新目标完成该实例](../../test/core/schedule.test.js#L148)<br>[Branch 在 entered 中触发后继 Phase 能读到已发布索引，外层旧 Phase 后继保留](../../test/core/schedule.test.js#L335)<br>[循环重入时重新抽选并在 entered 前发布 RNG，各次实例保存自己已选择的后续条目](../../test/core/schedule.test.js#L376) |
| [Schedule · Route 的主流程时间上下文](schedule.md#route-的主流程时间上下文) | [动态出生取得主线 Wave 和 Fragment 时基快照，之后 Route 的绝对等待按其出生时基推进](../../test/core/schedule.test.js#L427) |
| [Schedule · 等待关系与生命周期](schedule.md#等待关系与生命周期) | [计划与 entered 中动态出生的等待均先于各自 entered 可见，Wave 超时只清前进等待，最终等待在对应 Unit 完成离场后解除](../../test/core/schedule.test.js#L190)<br>[活 Unit 可只撤销自身 Wave 等待，操作本身不推进，也保留实例和最终等待](../../test/core/schedule.test.js#L269) |
| [Statistics · 资格与登记、个体结算](statistics.md#资格与登记) | [总数由主波计数 Spawn 推导，不因动态或不计数出生改变；entered 已可完成个体账务，死亡、出口与提前结算按独立资格一次性计数，动态登记与 Wait 独立](../../test/core/statistics.test.js#L49) |
| [Life Points · 个体出口结算](life-points.md#个体出口结算) | [调度出生先登记扣血量；自然及强制出口扣血，提前统计、死亡和取消登记不混淆，各实例完整离场消费一次登记](../../test/core/life-points.test.js#L11) |
| [Life Points · 资源与修改](life-points.md#资源与修改) | [两类生命共享前后 Hook，零量临时生命请求不参与前置加值；损失优先消耗临时生命，普通生命最低为零且无运行时上限；仅实际变化通知，首次普通生命损失可以重入扣减](../../test/core/life-points.test.js#L65) |
| [Navigation · 格图查询](navigation.md#格图查询) | [后继格查询遵循通行方式；路径含起终格并沿平滑后继链跳过中间格](../../test/core/battlefield.test.js#L84) |
| [Route · 运动目标与 Main 出口](navigation.md#运动目标与-main-出口) | [跨格 MOVE 用原格决定后继与不可达，末段仍为实际偏移目标；路线剩余距离保留该区分，直接抵达段保持欧氏长度](../../test/core/navigation/route.test.js#L67) |
| [Route · 运动目标与 Main 出口](navigation.md#运动目标与-main-出口) | [路线剩余距离按身体偏移投影修正首段、使用导航几何长度且排除瞬移路段，不用搜索代价](../../test/core/navigation/route.test.js#L42) |
| [Navigation · Route／Locomotion 的交互约束](navigation.md#routelocomotion-的交互约束) | [受力时路线等待继续经过且自主运动资格为 false，失衡结束当 Tick 不同时自主积分，随后恢复资格及下一 Tick 的自主推进](../../test/core/navigation/route.test.js#L160)<br>[所在格变为不可通时无显式运动目标也具备脱困资格，能移向邻格恢复，当前 MOVE 不因无导航建议而被消费](../../test/core/navigation/route.test.js#L187) |
| [Navigation · 控制选择与计时](navigation.md#控制选择与计时)、[Targeting · 空间与优先级](targeting.md#空间与优先级) | [距离只读普通路线；Override 按优先级及登记顺序取得控制，依次移除自动恢复；普通路线和未胜出的 Override 仍计时但不消费，Main 被 Alternative 替代时相对等待暂停，绝对等待仍推进](../../test/core/navigation/route.test.js#L101) |
| [Navigation · Checkpoint 与进入](navigation.md#checkpoint-与进入) | [MOVE 仅在进入时采样，读取不重抽，循环再进入才产生新样本](../../test/core/navigation/route.test.js#L233)<br>[TRACE 到达仍保留目标格和控制权，只有显式重启或移除会结束当前保留状态](../../test/core/navigation/route.test.js#L245) |
| [Navigation · 推进与同步操作](navigation.md#推进与同步操作) | [长即时无环链可以一次完成，当前即时循环让出而不阻塞 Tick](../../test/core/navigation/route.test.js#L222)<br>[APPEAR 等空间指令先发布消费结果再触发回调，继续时使用最新 Context](../../test/core/navigation/route.test.js#L322) |
| [Navigation · 公开操作](navigation.md#公开操作) | [路线重指派重建当前已进入指令，skipWait 只跳过允许跳过的相对等待](../../test/core/navigation/route.test.js#L208) |
| [Navigation · 运动目标与 Main 出口](navigation.md#运动目标与-main-出口) | [Main EXIT 检查独立于 Alternative 和 Override 的控制及 Main 计时，自然出口与无终点强制出口均通过全局 removed 提供 EXIT，一次完整离场只产生一次 EXIT 原因的 UNIT_REMOVED；requireFinish 决定是否允许未完成指令时退出，MOVE 到位仍留场且剩余距离为零，null 无固定终点](../../test/core/navigation/route.test.js#L272) |
| [Navigation · Locomotion](navigation.md#locomotion) | [身体半宽只延伸水平方向障碍接触范围，不能被当作圆半径](../../test/core/navigation/avoidance.test.js#L23)<br>[仅同时跨越两轴的斜角参与避障，多个穿入量先汇总再决定合力方向](../../test/core/navigation/avoidance.test.js#L30)<br>[WALK 避开超高费用格，FLY 只避开硬障碍](../../test/core/navigation/avoidance.test.js#L38)<br>[避障剔除当前行进方向分量，余量按历史速度缩放](../../test/core/navigation/avoidance.test.js#L45)<br>[不可通当前格选择最近的可通邻格恢复，允许斜向高代价格作为有效逃逸](../../test/core/navigation/avoidance.test.js#L55)<br>[驱动力与避障先合并并限力，随后积分速度并限速](../../test/core/navigation/locomotion.test.js#L25)<br>[落脚格反射只修改本次位移，不沿途扫掠或迭代反射](../../test/core/navigation/locomotion.test.js#L39)<br>[无 Route 也会推进自主目标；经过中间建议点不吸附；精确终点吸附并保留历史速度，自主运动资格不因残留速度而延续](../../test/core/navigation/locomotion.test.js#L51)<br>[无 Route 的 Unit 仍经 Runtime 推进受力运动](../../test/core/navigation/locomotion.test.js#L73)<br>[普通运动读取当前地块，遇阻反射本次位移而保留控制器速度](../../test/core/navigation/locomotion.test.js#L95)<br>[有效运动速度（含战斗倍率）、速度最小值和允许自行移动是不同事实；零速和限制均取消自主运动资格且保留历史速度](../../test/core/navigation/speed.test.js#L14) |
| [Navigation · 施力入口](navigation.md#施力入口) | [推击使用当前施力等级、加成与重量，开始运动前释放阻挡；阻挡和活动失衡均实时取消自主运动资格](../../test/core/navigation/unbalance.test.js#L64)<br>[零拉力查表结果或已注销施力者拒绝建立牵引](../../test/core/navigation/unbalance.test.js#L106)<br>[受力免疫既能拒绝创建，也能在现有失衡位移前终止该段](../../test/core/navigation/unbalance.test.js#L255) |
| [Navigation · 牵引的身份、近停和结束](navigation.md#牵引的身份近停和结束) | [已创建牵引保留采样后的力，改变施力和重量仅影响下一次创建](../../test/core/navigation/unbalance.test.js#L116)<br>[同一来源能建立多条独立牵引，只有唯一有效牵引可清共享速度](../../test/core/navigation/unbalance.test.js#L134)<br>[动态拉点可离开近停后恢复有效受力，移除其来源结束牵引而保留动量](../../test/core/navigation/unbalance.test.js#L158)<br>[默认 ONCE 不重复刹车，WHILE_NEAR 在再次受力后仍可重新清速](../../test/core/navigation/unbalance.test.js#L197)<br>[结束旧失衡段完成其牵引依赖，嵌套启动的新段及其身份继续有效](../../test/core/navigation/unbalance.test.js#L328) |
| [Navigation · 单步结算](navigation.md#单步结算) | [发布位移与通知后才清速，近停保留牵引实例，手动结束后失衡由后续推进结算](../../test/core/navigation/unbalance.test.js#L218)<br>[摩擦修正每步读取，后续失衡段同样使用该值，撤销后恢复配置底值](../../test/core/navigation/unbalance.test.js#L273)<br>[强制移动以实际 Shape 与障碍首次接触并滑动，通知读取已提交位置](../../test/core/navigation/unbalance.test.js#L305) |
| [Targeting · 查询组合](targeting.md#查询组合) | [同一绑定来源的伤害谓词在不同 BattleState 上读取当前受选限制](../../test/core/targeting/eligibility.test.js#L73) |
| [Targeting · 标准资格](targeting.md#标准资格) | [混合治疗接受 HP 或 EP 任一有效需求，仅 ACTIVE healFree 影响 HP 选敌](../../test/core/targeting/eligibility.test.js#L89)<br>[EP 选择用当前资源需求和 Burst 资格，未执行实际接收 Restriction](../../test/core/targeting/eligibility.test.js#L135)<br>[不同阵营与真正敌对关系分开，以调用者传入来源为基准判断](../../test/core/targeting/targetable.test.js#L59) |
| [Targeting · 空间与优先级](targeting.md#空间与优先级) | [HP 资格与显式原点及 Hitbox 几何分离，消失不再候选，变更受选类别立即影响同范围筛选](../../test/core/targeting/eligibility.test.js#L45)<br>[嘲讽比较读取带符号的有效属性及取偶舍入，动态贡献可改变排序](../../test/core/targeting/targetable.test.js#L74)<br>[普通仇恨按实体类别的权重竞争，剩余路线而非距攻击者排序，不随阵营改变](../../test/content/common/targeting.test.js#L48)<br>[无有效路线距离按零，跨桶按权重排序、同桶按 UID 升序](../../test/content/common/targeting.test.js#L61)<br>[二次优先将匹配项按原顺序交换到前缀，非匹配项不保证稳定](../../test/content/common/targeting.test.js#L76) |
| [Targeting · Targetable](targeting.md#targetable) | [按定义身份豁免时先选有效贡献，同函数不同定义保留独立，豁免胜出项不会恢复败项](../../test/core/targeting/targetable.test.js#L27) |

## Deployment

| 架构条款 | 验收结果与代表场景 |
| --- | --- |
| [Deployment · 静态内容与 Card](deployment.md#静态内容与-card) | [初始化先保留互异 Card 身份，添加后才能查询、成为可用的依赖目标，且按登记顺序追加](../../test/core/deployment.test.js#L59) |
| [Deployment · 待部署区顺序](deployment.md#待部署区顺序) | [两个 Card 收费变化都参与当 Tick 排序，同分与撤销规则均保留已排顺序，显式排序可同步重排](../../test/core/deployment.test.js#L80) |
| [Deployment · 部署历史](deployment.md#部署历史) | [多张不同价格的 Card 共用 Unit 蓝图，开场 Unit 无 Card，成功记录按实际顺序先于 entered 发布，且此时 Card 已关联新 Unit](../../test/core/deployment.test.js#L125) |
| [Deployment · 请求与统一资格](deployment.md#请求与统一资格) | [策略覆盖不能豁免库存、支付、地图和占格固有前提，免支付及合法零支付均保有本次真实部署事实](../../test/core/deployment.test.js#L304)<br>[Card Definition 与 DeployRequest 各在本身入口拒绝同列表重复限制 ID](../../test/core/deployment.test.js#L342)<br>[Card 同 ID 替换后删除不恢复旧限制，Request 仅本次覆盖，按 ID 合并后求有效组贡献；任一有效限制拒绝即不允许部署](../../test/core/deployment.test.js#L362) |
| [Deployment · 普通部署流程](deployment.md#普通部署流程) | [普通可部署地块查询不含本次请求限制，资格查询和实际操作共享报价与资格，拒绝无消费或构造前 Hook，成功先结账，再仅向本次 Card 派发构造前 Hook 接续 Unit.Input，然后构造和入场，并保留本次摆放方向](../../test/core/deployment.test.js#L178) |
| [Deployment · 卡牌费用](deployment.md#卡牌费用) | [同一默认报价请求按当前费用实际支付，采用费用覆写与有效的涨费倍率上限，分两段取整并最后加固定值，移除贡献后恢复费用](../../test/core/deployment.test.js#L396) |
| [Deployment · 离场结算](deployment.md#离场结算) | [撤退先退款、注销统一回收 Card，死亡无退款且即时清格，额度延后一秒归还，同一 Card 离场解除关联，再部署产生新身份而可反查旧来源](../../test/core/deployment.test.js#L396)<br>[SCRIPT、EXPIRED 解除 Unit 关联且不回收 Card、不返还 DP](../../test/core/deployment.test.js#L663) |
| [Deployment · 特殊移动](deployment.md#特殊移动) | [自身及外部移动均注销旧身份、免费创建同卡新 Unit，读取当前 COST／退款依据及实际部署位，沿用或指定方向，正常更新关联与历史、派发 entered；外部移动回收并累积涨费，自身移动不回收](../../test/core/deployment.test.js#L562)<br>[占用或无效落点导致创建失败仍注销旧 Unit，无退款且仅回收一次，未产生新部署历史；无来源 Card 不移动](../../test/core/deployment.test.js#L636) |
| [Deployment · 库存与计时](deployment.md#库存与计时) | [DEFAULT 按卡配置决定普通部署扣库存或免扣库存，均开钟；撤退不重置计时也不还库存，显式补货仍等待原冷却后方可部署](../../test/core/deployment.test.js#L682)<br>[QUEUED 追加与暂停保留当前段，可边恢复边部署，归零也每 Tick 最多转一份，当次 onTick 读取已发布库存](../../test/core/deployment.test.js#L717)<br>[持有上限同时计可用及待恢复，缩容优先保留队列、裁空清计时和暂停，在场上限只限制新部署](../../test/core/deployment.test.js#L793) |
| [Deployment · DP](deployment.md#dp) | [真实 Tick 产生的自然 DP 在同 Tick 部署命令前可用](../../test/core/deployment.test.js#L849)<br>[负 DP 半速、跨零保留已积进度，满额期间不积攒待恢复预算](../../test/core/deployment.test.js#L873)<br>[上限变更默认保留超额，显式裁剪只向下，有效下限控制足额支付，提高下限会同步补齐余额](../../test/core/deployment.test.js#L903)<br>[恢复倍率的登记与移除保留已经积累的自然回复进度](../../test/core/deployment.test.js#L953) |
| [Deployment · Slot](deployment.md#slot) | [有效限位增加可多部署，撤销不驱逐已有单位，超额时零占用部署仍允许](../../test/core/deployment.test.js#L510)<br>[基础不限位不受有限增量约束](../../test/core/deployment.test.js#L543) |

## Projectile 与 Terrain

| 架构条款 | 验收结果与代表场景 |
| --- | --- |
| [Projectile · 4. 创建、查询与内容更新](projectile.md#4-创建查询与内容更新) | [初始化仅预留身份，登记后入场能读取自己并接续嵌套创建，弹道保存自身阵营](../../test/core/projectile.test.js#L28) |
| [Projectile · 5. 时间推进](projectile.md#5-时间推进) | [固定候选轮到时取最新资格，先前弹道已经移除的候选不再执行](../../test/core/projectile.test.js#L72)<br>[Runtime 在整 Tick 起点锁定弹道，Unit 和 Action 阶段创建的弹道都立即入场、下一 Tick 才推进](../../test/core/projectile.test.js#L118) |
| [Projectile · 外部变速与运动](projectile.md#外部变速与运动) | [选择支持变速的弹道，多来源相乘，同 ID 覆盖及独立撤销都体现在后续实际位移](../../test/core/projectile.test.js#L89) |
| [Projectile · 6. 终止请求与 Finalize](projectile.md#6-终止请求与-finalize) | [登记期间当场结束可进入结束程序，回调看到 ENDING 与指定原因，随后注销](../../test/core/projectile.test.js#L55) |
| [Projectile · 移除与消除](projectile.md#移除与消除) | [普通停止可对当前原目标结算保底，可消除弹道收到 ELIMINATED 则跳过保底](../../test/content/projectiles/arrow.test.js#L69) |
| [Projectile · 7. 命中与内容状态](projectile.md#7-命中与内容状态) | [目标暂时消失仍使用实时位置，几何抵达尝试原目标但接收可拒绝，普通弩箭立即终止](../../test/content/projectiles/arrow.test.js#L50)<br>[伤害同步回调前已发布位置、目的地、累计寿命及命中记录，停止弹道不造成二次命中，历史状态不变](../../test/content/projectiles/arrow.test.js#L84)<br>[箭从在场来源读最新攻击力，来源注销后维持弹道并使用发射样本](../../test/content/projectiles/arrow.test.js#L115)<br>[目标注销后仍朝最后记忆位置飞行，到达不会改为命中该处新对象](../../test/content/projectiles/arrow.test.js#L137)<br>[五秒累计到期先结束并仍执行普通保底，不执行同 Tick 的抵达运动](../../test/content/projectiles/arrow.test.js#L154)<br>[减速后的 Bolt 保留小数寿命与抵达容差，命中前提交追踪运动结果](../../test/content/projectiles/bolt.test.js#L13) |
| [Occupancy · 与其他领域协作](occupancy.md#与其他领域协作) | [平台固定允许远程部署并设置障碍移动成本，立即释放其地面乘员的阻挡；地块普通阻挡权仍可由其他单位使用](../../test/content/devices/shooting-platform.test.js#L41)<br>[平台禁止地面阻挡、允许空中阻挡，地块豁免不影响平台自身限制](../../test/content/devices/shooting-platform.test.js#L53)<br>[平台移除完整击倒自己的乘员且保留别格单位，同时恢复本格地形](../../test/content/devices/shooting-platform.test.js#L64) |
| [Terrain · Content 行为](terrain.md#content-行为) | [箱体禁止登记格部署，普通阻碍成本为 1000 而地穴固定成本不变，离场只恢复自己负责的属性](../../test/content/devices/tiles.test.js#L43)<br>[源石分格入场并独立保留期限，覆盖暂停弱效果周期后延续，离格和控制器实际停用后按自身期限结束，ENVIRONMENT 正常接收而不授 HIT](../../test/content/terrain.test.js#L87)<br>[沼泽相邻格保留叠层周期，本步有效重量分辨单双层，停用撤销修正，重新启用恢复已积层数且计时不变，离开撤销效果](../../test/content/terrain.test.js#L156)<br>[深水只影响地面敌人，地穴检查强制移动落点及空地变化，移除符合资格的单位](../../test/content/terrain.test.js#L195)<br>[烟雾按我方 DEFAULT 资格接纳地面及空中，建立阻挡不破隐，离开取消](../../test/content/terrain.test.js#L235) |
| [Terrain · 地形接触与调度](terrain.md#地形接触与调度) | [Runtime 在统一 Effect 阶段扫描当前实际位置，移动后的落点由下一次扫描接纳](../../test/content/terrain.test.js#L261) |

## Hook 与伤害／治疗的回归语义

| 架构条款 | 验收结果与代表场景 |
| --- | --- |
| [Vitality · 自然 HP 回复](vitality.md#自然-hp-回复) | [自然恢复在 Effect 后 Action 前按当前属性推进，不经普通治疗，消失可自然恢复而零 HP 不可](../../test/core/vitality.test.js#L30) |
| [Vitality · HP 减少提交前后](vitality.md#hp-减少提交前后) | [保护读写完整 Health，按当前宿主提交并先输出 Event，嵌套后继不改原报告，失去宿主不提交](../../test/core/vitality.test.js#L131) |
| [Vitality · 负生命与资源分配](vitality.md#负生命与资源分配) | [MaxHP 与债务按最新容量处理，恢复先填债再恢复生命并分离溢出，恢复导致离场也保留实际报告](../../test/core/vitality.test.js#L243) |
| [Elemental · 3. 查询、结算与资源提交](elemental.md#3-查询结算与资源提交) | [五条 EP 独立扣减、各得同额治疗并按当前容量归位，零收益不通知 healed，回复无需 Vitality](../../test/core/elemental.test.js#L304) |
| [Elemental · 4. Hook、提交事实与同步重入](elemental.md#4-hook提交事实与同步重入) | [EP 耗尽先发布 Burst 和标准输出，再通知资源损伤与 Applied](../../test/core/elemental.test.js#L220)<br>[同步取消新 Burst 抑制后续标准输出，原 EP 损失和身份报告仍有效](../../test/core/elemental.test.js#L264) |
| [Elemental · 5. 完整结束与离场](elemental.md#5-完整结束与离场) | [结束通知中新建爆发不会被旧 Ref 改写，已有独立眩晕只按自身期限解除](../../test/core/elemental.test.js#L127) |
| [Elemental · 6. 时间推进](elemental.md#6-时间推进) | [敌方凋亡依消耗的恢复预算推进元素伤害及攻击衰减，停钟无输出、变速仍走完同一周期](../../test/core/effects/elemental.test.js#L115)<br>[爆发期间拒收普通 EP，消失仍按当前速度和 MaxEP 推进，完成或取消后撤销根依赖输出](../../test/core/elemental.test.js#L39)<br>[缩短恢复保留已推进量，耗尽可直接以最新 MaxEP 回填，清理根附属且不补发输出和治疗](../../test/core/elemental.test.js#L86)<br>[零恢复预算仍可保留安装时业务及独立眩晕，不执行后续周期](../../test/core/elemental.test.js#L179) |
| [Elemental · 2. Burst Effect 与标准规则](elemental.md#2-burst-effect-与标准规则) | [两套侵蚀预设的减防都在恢复后保留，再次爆发叠加且触发本次伤害](../../test/core/effects/elemental.test.js#L71)<br>[我方预设的凋亡结算十五次法术脉冲和扣 SP，根存续封住发动及回复并在结束后恢复](../../test/core/effects/elemental.test.js#L85)<br>[未消耗的神经麻痹在根结束后仍中止行动，续爆重置剩余层数](../../test/core/effects/elemental.test.js#L172) |
| [Elemental · 狂躁的行动与时间累加](elemental.md#狂躁的行动与时间累加) | [我方预设的狂躁同一执行只计其首次释放，技能单独累加，伤害封顶并允许 HIT，结束恢复根后独立程序仍持续](../../test/core/effects/elemental.test.js#L195)<br>[只有 Skill 的宿主也监听成功激活，激活被拒绝不累加](../../test/core/effects/elemental.test.js#L255)<br>[敌方预设的狂躁用独立 ACTIVE Tick 计数，不随恢复变速，不给 HIT，保留最后一次脉冲](../../test/core/effects/elemental.test.js#L277) |
| [Resource · Calculate 与 Apply 的语义边界](resource.md#calculate-与-apply-的语义边界) | [接收和提交前 Hook 的资源改写作为当前结算基线，Applied 中发生的变化不能重写本笔报告](../../test/core/resource/application.test.js#L316)<br>[HP 计算输出零拒绝，正输出接收为零仍提交，提交后目标离场跳过剩余目标通知，来源继续读取已固定报告](../../test/core/resource/application.test.js#L567)<br>[满血治疗仍能产生溢出，自疗分别通知双 Applied 但只一次 Completed，消失目标可受实际治疗不能受普通 HP 或 EP 损伤](../../test/core/resource/application.test.js#L1059)<br>[以 EP 治疗验证公式可修正负输入，最终负输出归零且不执行 Apply 接收](../../test/core/resource/calculation.test.js#L231) |
| [Resource · 请求分类](resource.md#请求分类) | [前置取消跨准入保留且阻止 HIT，但准入通过仍可通知接收，解除保护后才恢复受伤及 HIT](../../test/core/resource/application.test.js#L166)<br>[LOSS 可穿过不在场及无敌限制，仍接续普通损伤流程，但本笔不给 HIT](../../test/core/resource/application.test.js#L675)<br>[环境 EP 用同一抗性和接收流程，基于 Nature 的取消可由本次调用豁免](../../test/core/resource/application.test.js#L760) |
| [Resource · 基础公式与弱点选择](resource.md#基础公式与弱点选择) | [计算采用最终伤害类型与采样防御，Apply 接续已采样数额，计算不启动接收](../../test/core/resource/calculation.test.js#L43)<br>[EP 抗性与 HP 元素抗性独立，基础保底可被 Output 继续降低，已计算 EP 输出不受后续抗性变化重算](../../test/core/resource/calculation.test.js#L180) |
| [Resource · 弱点伤害的项目规则](resource.md#弱点伤害的项目规则) | [各 Calculate 从同一原版本独立结算嵌套业务，只发布所选分支的状态和一次 Apply](../../test/core/resource/calculation.test.js#L137) |
| [Resource · 接收工作值、数值固定与取消](resource.md#接收工作值数值固定与取消) | [禁用取消理由及固定量约束工作值单向演进，提前完成的治疗、恢复及反伤不回滚](../../test/core/resource/application.test.js#L428) |
| [Resource · 本次 Hook 排除、取消权限与接收豁免](resource.md#本次-hook-排除取消权限与接收豁免) | [排除按 Key 或 ID 作用于本次各宿主，Calculate、Apply 和嵌套业务独立，同名不同 Key 不受影响](../../test/core/resource/application.test.js#L39)<br>[同一次豁免按最新有效限制复检，不传给没有明确选项的嵌套伤害](../../test/core/resource/application.test.js#L265) |
| [Resource · 生命状态、通知与离场](resource.md#生命状态通知与离场) | [零 HP 直到 Applied 后才确认离场，正常治疗拒绝，直接恢复可保留原阻挡，未恢复才清理](../../test/core/resource/application.test.js#L823) |
| [Resource · 有符号 HP 调整](resource.md#有符号-hp-调整) | [调整经增减方向接收与提交，忽略普通伤害限制但仍受取消与生命保护；共享负生命分配和击杀归属，不产生普通伤疗 Event／Applied／Completed](../../test/core/resource/application.test.js#L1138) |
| [Resource · 单笔击杀结果与 targetKilled](resource.md#单笔击杀结果与-targetkilled) | [嵌套损伤首次获确认，不因延迟注销而重复归属，仍登记的 ENDING 击杀者可异于请求来源](../../test/core/resource/application.test.js#L931)<br>[Completed 启动的致死后继不能改写已经固定的外层击杀结果](../../test/core/resource/application.test.js#L1028) |

## Event 的回归语义

| 架构条款 | 验收结果与代表场景 |
| --- | --- |
| [Event · 类型归属与收集](event.md#类型归属与收集) | [四种成功结算输出实际变化，HP 取消输出零而 EP 损伤取消无输出，下一 Tick 清空而旧状态仍可读](../../test/core/event.test.js#L20) |
| [Event · Content Event](event.md#content-event) | [普通对象字面量不能伪装成已声明的 Key 或 Content Event，载荷类型随 Key 校验和恢复](../../test/core/types.test.js)<br>[同名不同 Key 不匹配；Content Event 与 Core Event 按发生顺序追加，使用当前 Tick 并遵守相同清空与历史保留语义](../../test/core/event.test.js)<br>[攻击开始由 Content 的 attackStarted Key 输出来源与主目标，释放及结束仍使用 Action Event](../../test/content/actions/attack.test.js) |
| [Event · 输出时点与业务独立](event.md#输出时点与业务独立) | [爆发保留发生时位置，Tick 内后续移动和死亡不会改写历史 Event](../../test/core/event.test.js#L80) |

## 静态资料、关卡与单位内容

| 架构条款 | 验收结果与代表场景 |
| --- | --- |
| [Content · 关卡装配](content.md#关卡装配) | [关卡单独生成可见预置、选定出生、部署及生命资源，调用者合入独立手牌；不解释未选中的预置、Action 或地块 Prefab](../../test/content/level/create.test.js#L81)<br>[拒绝不支持的关卡规则、干员排除和预置卡](../../test/content/level/create.test.js#L109)<br>[独立编队合入时保留出怪选择消耗后的 RNG](../../test/content/level/create.test.js#L120) |
| [Content · 单位内容的归属](content.md#单位内容的归属) | [四星](../../test/content/operators/roster.test.js#L170)、[五星](../../test/content/operators/roster.test.js#L174)干员分别构造 Unit 与 Card，按部署资格携带两项技能及各档模组进入战斗<br>[四星](../../test/content/operators/roster.test.js#L178)、[五星](../../test/content/operators/roster.test.js#L196)配置边界与[未支持模组拒绝](../../test/content/operators/roster.test.js#L211)<br>[艾雅法拉编队效果独立合入](../../test/content/operators/caster/core-caster/eyjafjalla.test.js#L42)，[仅 X2/X3 提供编队效果](../../test/content/operators/caster/core-caster/eyjafjalla-talents.test.js#L96)，[预置本体不自动提供该效果](../../test/content/operators/caster/core-caster/eyjafjalla-talents.test.js#L108) |
| [Content · Core 标准机制与 Content 共享工厂](content.md#core-标准机制与-content-共享工厂) | [泡泡接收阶段反伤与攻击削弱](../../test/content/operators/defender/protector/bubble.test.js#L83)、[蛇屠箱缴械、阻挡数和百分比回复](../../test/content/operators/defender/protector/cuora.test.js#L67)、[砾双段释放、衰减屏障及基于原始部署费的光环](../../test/content/operators/specialist/executor/gravel.test.js#L78) |
| [Content · Core 标准机制与 Content 共享工厂](content.md#core-标准机制与-content-共享工厂) | [云迹起降状态和多目标飞行攻击](../../test/content/operators/specialist/skyranger/cloudtrail.test.js#L63)、[波登可持续范围弹道、沉默和离场留存](../../test/content/operators/supporter/decel-binder/podenco.test.js#L128)、[宴低血属性、庇护与攻击自疗](../../test/content/operators/guard/soloblade/utage.test.js#L136)、[伊桑逐目标束缚、毒伤和移速光环](../../test/content/operators/specialist/ambusher/ethan.test.js#L74)<br>[波登可完成施法后，外源补满 SP 即可再次发动并发射第二个孢子弹道](../../test/content/operators/supporter/decel-binder/podenco.test.js#L164) |
| [Data · 干员静态资料](data.md#干员静态资料)、[Deployment · 静态内容与 Card](deployment.md#静态内容与-card) | [造型仪库存、召唤物模组及场上限](../../test/content/operators/supporter/artificer/roberta.test.js#L54)<br>[主动撤退造型仪不返费，并清除未耗尽的护盾与防御贡献](../../test/content/operators/supporter/artificer/roberta.test.js#L93)<br>[禁抵挡、生命流失与直接调整不消耗库存](../../test/content/operators/supporter/artificer/roberta.test.js#L114)<br>[同目标的多个造型仪护盾按 DEFAULT 候补接替，分别消费库存](../../test/content/operators/supporter/artificer/roberta.test.js#L137)<br>[更换保护对象不重置库存](../../test/content/operators/supporter/artificer/roberta.test.js#L216) |
| [Deployment · 静态内容与 Card](deployment.md#静态内容与-card) | [野鬃的原始费用上限与 X 模组部署费用上限政策](../../test/content/operators/vanguard/charger/wild-mane.test.js#L37)、[不支持的返费天赋数据拒绝](../../test/content/operators/vanguard/charger/wild-mane.test.js#L55)、[实际返费与击杀回费](../../test/content/operators/vanguard/charger/wild-mane.test.js#L155) |
| [Data · 业务输入](data.md#业务输入) | [实际场景中的沼泽与深水控制器被绑定为无宿主 Effect，所选真实技能黑板提供各自地形参数](../../test/content/level/predefined.test.js#L91) |
| [Action · 8. 普通攻击、释放 Hook 与移动](action.md#8-普通攻击释放-hook-与移动) | [作者帧换算保留 Begin 与连续小数，负上限按无限制规范化](../../test/content/actions/timing.test.js#L12) |
| [Data · 共享读取与换算](data.md#共享读取与换算) | [预置个体指定技能级别并覆盖黑板时，实际场景参数使用覆盖值](../../test/content/level/predefined.test.js#L112) |
| [Data · 干员静态资料](data.md#干员静态资料) | [按角色身份连接组织标签、养成、范围与选定技能数据，解析结果可组装 Unit Definition，转换范围并保留技能费用和黑板](../../test/content/operators/parameters.test.js#L39)<br>[完整原表保留未消费原始行和模式候选，常规内容只解释本次选中数据；未选中 AMMO 等级不影响当前构造，选中时共享入口拒绝该配置](../../test/content/operators/parameters.test.js#L63)<br>[阶段成长保留连续基础间隔，只对整数属性舍入，并拒绝越过定级上限](../../test/content/operators/parameters.test.js#L113)<br>[界面潜能映射累积原表等级，同一份潜能同时影响基础修正与可用天赋候选](../../test/content/operators/parameters.test.js#L121)<br>[信赖独立插值和舍入后叠加，超过 100% 与 100% 战斗属性一致](../../test/content/operators/parameters.test.js#L135)<br>[实际技能按解锁与专精门槛选择，校验跨表身份，专精后读取新的费用和倍率](../../test/content/operators/parameters.test.js#L149)<br>[同个精英阶段内可以跨级更换天赋候选，天赋额外攻击不写进基础攻击属性](../../test/content/operators/parameters.test.js#L253)<br>[模组各阶段用各自总属性并检查信赖、等级、归属，替换候选仍受潜能和所选模组身份约束](../../test/content/operators/parameters.test.js#L262)<br>[模组的纯数据槽覆盖或追加天赋时保留原生身份和字符串黑板](../../test/content/operators/parameters.test.js#L284) |
| [Data · 干员静态资料](data.md#干员静态资料)、[Content · 单位内容的归属](content.md#单位内容的归属) | [全部 55 个已接入技能的调度由具体行为声明，改变原表 skillType 不改变对应策略](../../test/content/operators/roster.test.js#L248)<br>[多技能干员的 53 个技能槽使用明确 S1/S2/S3 判别](../../test/content/operators/roster.test.js#L283)<br>[547 个支持技能等级的显式回复模式与所选 SP 数值](../../test/content/operators/roster.test.js#L359)，[原表来源校验、数值覆写及未选中等级隔离](../../test/content/operators/roster.test.js#L370)<br>[全部 55 槽的持续类型入口守卫](../../test/content/operators/roster.test.js#L415)<br>[全部技能槽不消费 prefabId](../../test/content/operators/roster.test.js#L429)，[精确 SkillID 绑定](../../test/content/operators/parameters.test.js#L162)，[数值黑板与模块阶段入口](../../test/content/operators/parameters.test.js#L194)、[艾雅法拉专属校验](../../test/content/operators/caster/core-caster/eyjafjalla-parameters.test.js#L52)<br>[云迹 S1 无 SP、无支付通知，S2 正常自然回复](../../test/content/operators/specialist/skyranger/cloudtrail.test.js#L63) |
| [Data · 敌人静态资料](data.md#敌人静态资料) | [猎狗绑定确认的固定运动配置，解析属性进入回血、位阶和元素抗性绑定，零阻挡容量不改变被阻挡体积；拒绝未支持的 Prefab、运动方式及眩晕免疫](../../test/content/enemies.test.js#L78)<br>[等级继承与关卡覆盖逐字段依 m_defined 合并，显式零扣血量及标签、位阶、回血规范化](../../test/content/enemies/parameters.test.js#L17)<br>[基础、选中等级和关卡原始层分别保留技能、天赋及共享 SP，同层普通属性仍正常读取](../../test/content/enemies/parameters.test.js#L51) |
| [Data · 静态配置与数值](data.md#静态配置与数值) | [真实预置保留别名、隐藏和登记坐标，具体装置声明固定分类、战斗筛选标签及受选类别，并读取可变的角色组织标签、生命、回血与嘲讽](../../test/content/level/predefined.test.js#L27)<br>[未选中潜能的未支持公式不影响通常装配，选中才在内容配置入口拒绝](../../test/content/operators/parameters.test.js#L304)<br>[标签转换保留大小写和首次出现顺序，重复项去除，缺源和无效成员在入口拒绝](../../test/content/common/tags.test.js#L6) |
| [Navigation · Checkpoint 与进入](navigation.md#checkpoint-与进入) | [原始运动方式独立于 Plan 保存，原生巡逻解析成 MOVE 与 GOTO，四类 WAIT 各保留其时间基准并换算为 Tick；普通原始终点转换为 EXIT 并保留完成要求，无终点转换为 null](../../test/content/level/route-schedule.test.js#L55) |
| [Navigation · 施力入口](navigation.md#施力入口) | [关卡可设推击倍率，显式零不会被默认值覆盖](../../test/content/level/create.test.js#L81) |
| [Schedule · 静态计划](schedule.md#静态计划) | [主线加权组先选 Action，按原顺序展开选中组的 count/interval、传递运动方式、独立计数资格和无害扣血量，预处理拒绝不支持的 Pack](../../test/content/level/route-schedule.test.js#L99) |
| [Data · 路线静态资料](data.md#路线静态资料) | [真实 dragon Branch 的敌人未定义扣血量时使用原生默认值 1，不受 Branch 计数资格影响](../../test/content/level/route-schedule.test.js#L79) |
| [Schedule · Branch 抽选与同步重入](schedule.md#branch-抽选与同步重入) | [Branch 保持完整候选组和来源顺序，把抽选和随机状态消耗留给 Runtime](../../test/content/level/route-schedule.test.js#L153) |
| [Schedule · 等待关系与生命周期](schedule.md#等待关系与生命周期) | [关卡 Action 与敌人数据库的统计豁免转换为独立的出生资格和 Wait，普通计数与等待及实际离场相互区分；未计数敌人仍按关卡覆写的损失量扣血](../../test/content/level/route-schedule.test.js#L171) |
| [Action · 8. 普通攻击、释放 Hook 与移动](action.md#8-普通攻击释放-hook-与移动) | [弩手按固定作者事件释放、弹箭以已确认速度到达才造成伤害，恢复期间继续停步并在结束后恢复路线，注册攻击方式汇总 ALL](../../test/content/enemies.test.js#L196)<br>[首次攻击等待 Begin，连续攻击跳过，目标间断或中止后的下一轮恢复 Begin](../../test/content/operators/guard/dreadnought/melantha.test.js#L69) |
| [Content · Core 标准机制与 Content 共享工厂](content.md#core-标准机制与-content-共享工厂) | [登场面向读取首检查点执行完的最新位置及后继移动目标](../../test/content/enemies.test.js#L114)<br>[真实弩手近远模式切换不覆盖对方冷却，分别按自己 ready 时间再次输出](../../test/content/enemies.test.js#L237) |
| [Targeting · 调用业务](targeting.md#调用业务) | [猎狗可攻击真正阻挡自己的隐匿目标，命中仍尊重无敌](../../test/content/enemies.test.js#L141)<br>[弩手近战绑定实际阻挡关系，未阻挡时使用对地远程选择且仍受远程默认限制](../../test/content/enemies.test.js#L160)<br>[玫兰莎即使建立阻挡也保持普通攻击的隐匿资格](../../test/content/operators/guard/dreadnought/melantha.test.js#L60)<br>[普通近战优先绑定实际阻挡目标，不受普通范围受选类别限制，补足不重复](../../test/content/operators/guard/dreadnought/melantha.test.js#L106)<br>[弩手原绑定目标退场后仍到达释放时点，但不重选或发射弹道](../../test/content/enemies.test.js#L269) |
| [Content · 语义证据与项目政策](content.md#语义证据与项目政策)、[Tactical · 已确认的项目政策](tactical-semantics.md#已确认的项目政策) | [固定配置使天赋与 S1 同时作用于实际攻击，技能到期后保留永久天赋](../../test/content/operators/guard/dreadnought/melantha.test.js#L42)<br>[环境伤害可被盾抵挡并触发自疗，已满足本笔资格的普通 HIT 回复不回滚](../../test/content/operators/defender/juggernaut/mudrock.test.js#L80)<br>[护盾满层继续推进充能，清空后按此前周期准时获得盾，有效时实际抵挡](../../test/content/operators/defender/juggernaut/mudrock.test.js#L95)<br>[X 模组用当前 MaxHP 计算盾疗，普通伤害按萨卡兹与实际阻挡关系区分减伤](../../test/content/operators/defender/juggernaut/mudrock.test.js#L107)<br>[成功 BLOCKED 才耗盾、自疗、额外授 SP，权限禁止或已取消时保留盾，FIXED 与 NORMAL 各守数值规则](../../test/content/operators/defender/juggernaut/mudrock.test.js#L125)<br>[S2 缺适格目标时不激活也不支付已满足的费用](../../test/content/operators/defender/juggernaut/mudrock.test.js#L182)<br>[S2 可取代已释放普攻的恢复，先自疗、按 UID 升序向绑定目标输出，层级变化不重新筛选或补选，在规定时刻解除目标控制](../../test/content/operators/defender/juggernaut/mudrock.test.js#L190)<br>[S2 可截断未释放的普攻，推进过本应命中的时刻仍只有技能伤害](../../test/content/operators/defender/juggernaut/mudrock.test.js#L244)<br>[具体内容参数解析器明确拒绝 Y 模组，防止套用 X 的已实现行为](../../test/content/operators/defender/juggernaut/mudrock.test.js#L267) |
