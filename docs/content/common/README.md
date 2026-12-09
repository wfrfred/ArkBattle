# 公共内容配方

本页登记可选的共享 Content 工厂及实际适用边界，不保存另一套 Core 协议。归属规则见[Content](../../architecture/content.md#内容目录与共享规则)；各子职业的共享行为见对应分支 README，具体内容绑定见单内容备忘。

## 工厂与领域入口

常用共享入口如下，接口声明以源码为准，具体机制遵循对应领域契约。

| 目的 | 入口 | 契约 |
| --- | --- | --- |
| 同宿主变更 | [core/unit/index.ts](../../../src/core/unit/index.ts)（变参 compose、optional、update） | [批量变更](../../architecture/api-conventions.md#51-unit-完整操作与批量变更) |
| Effect 构造与时间 | [core/effect/index.ts](../../../src/core/effect/index.ts)（composeEffect、duration）、[expiration.ts](../../../src/core/effect/expiration.ts)（remainingTime） | [Effect](../../architecture/effect.md) |
| 标准效果 | [abnormal/index.ts](../../../src/core/effects/abnormal/index.ts)、[protection.ts](../../../src/core/effects/protection.ts)、[elemental/](../../../src/core/effects/elemental/) | [Effect](../../architecture/effect.md)、[Elemental](../../architecture/elemental.md) |
| 随机操作 | [core/battle/rng.ts](../../../src/core/battle/rng.ts)（BattleState）、[core/common/rng.ts](../../../src/core/common/rng.ts)（Seed） | [查询与局部计算](../../architecture/functional-core.md#查询与局部计算) |
| 集合查询 | [query.ts](../../../src/core/common/query.ts)、[predicate.ts](../../../src/core/common/predicate.ts)、[collection/diff.ts](../../../src/core/common/collection/diff.ts)、[order.ts](../../../src/core/common/collection/order.ts) | [查询与候选](../../architecture/api-conventions.md#查询与候选) |
| 行动与输出 | [actions/](../../../src/content/common/actions/)（含 timeline、timed、replacement）、[targeting.ts](../../../src/content/common/targeting.ts)、[Resource](../../architecture/resource.md#请求分类)、[projectiles/](../../../src/content/common/projectiles/) | [Action](../../architecture/action.md)、[Targeting](../../architecture/targeting.md)、[Resource](../../architecture/resource.md)、[Projectile](../../architecture/projectile.md) |
| 数据读取与换算 | [data/](../../../src/data/)、[core/tick.ts](../../../src/core/tick.ts) | [共享读取与换算](../../architecture/data.md#共享读取与换算) |

## 能力与类别内共享

`content/common/capabilities.ts` 提供跨类别的独立能力配置工厂，而非统一 Unit 模板。`targetable(category, hatred, taunt)` 要求显式指定受选类别、仇恨策略和嘲讽值；`vitality`、`offense`、`actionAttributes` 和 `elemental` 返回相应 Core Definition 或配置片段，不依赖 `Operator` 或其他类别基型。调用 `elemental` 时明确传入元素容量（maxEp）、元素抗性、元素伤害抗性和爆发表；工厂仅提供共同的属性边界、元素损伤回复速率 0 与爆发回复速度 1 等基础配置。各具体单位仍决定自身具备哪些能力及相应数值，特殊机制也可直接声明 Definition。干员类别的 Blocker、Deployable 及普通 Unit 基型装配归 `content/operators/common/unit.ts`。

涉及原始费用资格时，共享 [`originCost(battle, unit)`](../../../src/content/operators/common/card.ts) 只按关联 Card 的初始化静态 `definition.dp.parameters` 计算基础费用，不聚合运行时费用贡献、再部署涨费或最终费用折算。无关联 Card 返回 `null`，与真实 0 费卡区分；Unit Definition 不重复保存 Card 费用。截云与历阵锐枪芬共享 `firstDeploymentAdjustment` 配方：初始最终费项在成功扣费后登记反向贡献并移除本次消费 Hook，不污染基础费用或普通 Card 工厂。

罗比菈塔与战术家的召唤物通过[主人身份查询](../../../src/content/operators/common/summon-owner.ts)共享 Card ／预置 Unit 的身份解析及当前在场主人查询；各自的供牌、召唤物生命周期和所属关系规则仍留在对应内容。

## 行动与输出

[普通选敌](../../../src/content/common/targeting.ts) 提供普通仇恨比较、近战策略与敌方存在资格；普通近战与敌方攻击如何使用它见 [Targeting](../../architecture/targeting.md#空间与优先级)。特殊排序、限额及名单绑定政策由具体内容决定，输出不机械重做普通索敌。

普通攻击的时间轴、定时行动、释放、绑定、攻击轮采样、替代型组合及弹药的完整契约见 [Action](../../architecture/action.md#8-普通攻击释放-hook-与移动)。攻击工厂显式提供 `normalAttack`、`applyWay`、`prepare`（简单有目标攻击可用 `select` 与 `timing`）及 `output`，不解释声明式输出列表。具体异常政策在工厂产出后由所属机制组合，不由公共行动模板传递。弹药工厂还要求明确每次消耗 `ammoPerAction`；消费与耗尽检查的时点及取消收尾见 Action。普通及特殊伤害使用 [Resource](../../architecture/resource.md#请求分类) 的请求构造与所属结算入口；来源、性质、攻击类别、施加途径、HIT 许可及死亡归属由实际输出声明；攻击轮样本 attackHit 必须明确提供（独立输出显式 null），不由范围、距离、来源或技能状态猜测。

[普通技能开场](../../../src/content/common/actions/startup.ts)（startup）同步禁启及取消常规攻击，固定时长等待后解除限制；prepare 只准备本轮输入。未支付开场的绑定、调度、正常完成提交及取消语义见 [Skill](../../architecture/skill.md#5-发动与完整结束)，不经自动行动选择。

[链式结算](../../../src/content/common/actions/chain.ts) 按消费者提供的候选与比较器预先确定单链去重名单，再按锁定段计划结算各跳倍率；选中时可标识免费段，不占目标预算也不衰减下一跳，付费预算用尽即停止；中途失效的目标不补选、不改变锁定计划。链愈师配方的本段受疗倍率独立计算，不传递后续段；命中附件同时获得发射时来源快照与当前可用来源，确保离场后仍可区分实际来源身份。首段弹道使用 [tracking.standard](../../../src/content/common/projectiles/tracking.ts) 的标准追踪运输配方，完整结束回调沿用 Core 契约；单体命中与链式落点重选由各自策略决定。验收见[共享链式结算](../../../test/content/actions/chain.test.js)。

[抵达周期窗口](../../../src/content/common/projectiles/arrival-pulse.ts) 只约定抵达时立即首击、独立驻留期限和后续周期，相位保留且不补发错过的脉冲；期满优先于命中。具体技能负责移动、命中资格、输出及占用关系。逐目标接触冷却、接触光环不复用该配方。验收见[共享周期窗口](../../../test/content/projectiles/arrival-pulse.test.js)。

[普通单体追踪弹道](../../../src/content/common/projectiles/single-target.ts) 合并抵达、到期和普通停止的命中尝试，ELIMINATED 不输出；来源采样、目标资格与终止协议见 [Projectile](../../architecture/projectile.md#7-命中与内容状态)。

## 效果

[入场与接触光环](../../../src/content/common/aura.ts) 的资格采样、子项安装和精确清理、清洗重连等生命周期政策见 [Effect](../../architecture/effect.md#8-aura-的支持边界)。两种配方都只针对实际因 CLEARED 结束的附着重连，其他提前结束不会隐式重新安装。配方只组织所属接触或入场作用域，具体子项负责条件、动态贡献和独立残留；弹道接触场不强行复用单位配方。

[毒效果](../../../src/content/common/effects/poison.ts) 复用原生 `poison` 模板的持续伤害程序：同一 Effect ID 按目标 EXTEND，重复附加保留首次威力、周期相位及程序来源；每秒结算法术伤害，普通伤害来源为空，击杀归属保留原施加者。不同原生 Buff 身份由调用者给出，具体持续时间及威力来自选中配置。验收见[共享毒效果](../../../test/content/common/poison.test.js)。
