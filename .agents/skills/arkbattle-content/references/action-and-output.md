# Action、技能时序与伤疗输出

领域权威：[Action](../../../../docs/architecture/action.md)、[Skill](../../../../docs/architecture/skill.md)、[Resource](../../../../docs/architecture/resource.md)、[Targeting](../../../../docs/architecture/targeting.md)、[Projectile](../../../../docs/architecture/projectile.md)。实际配方及 L2 入口查[公共设施目录](../../../../docs/content/common/README.md)，分支攻击与治疗查所属 README。以下从行动身份开始，逐层确定时序、绑定与输出。

## 1. 先确定行动与技能的关系

1. 根据真实机制选择行动组织方式：

| 真实行为 | 表达 |
| --- | --- |
| 常规普通攻击 | 完整 `createNormal` 工厂，使用 `normal-attack`/`normal-heal`，声明选敌、面向、时钟、释放及输出。 |
| 共享攻击机会的强力击 | 普通与强化使用未封装行为，交给替代型组合器共享时钟；强化成功后锁定该轮行为及激活。 |
| 技能独占攻击形态 | 由选中技能提供独立 Action，按真实激活态切换，明确中断与恢复。 |
| 不攻击的开场/装填/独立施法 | 表达独立 Action，按实际行为决定是否有攻击 RELEASE；分别处理未付费开场及已激活施法。 |
| 弹药攻击 | 明确容量、消费时点、耗尽检查时点和取消/STOP 收尾，按精确激活选择对应配方；扣弹与技能结束是两个时点。 |

2. 构造实际 Definition：显式 `normalAttack`、`applyWay`、period/时序、prepare 或 select、output 及 hitType（无攻击的定时 Action 使用其对应定义）。
3. 在 Unit 装配中按已选技能提供实际 Action，并按其生命周期实现选择及结束。

**范例**：[极光 attack.ts](../../../../packages/battle/src/content/operators/defender/duelist/aurora/attack.ts) 的完整单目标普通攻击；[海沫 s1.ts](../../../../packages/battle/src/content/operators/guard/reaper/highmore/s1.ts) 的替代型强力击，重点看两种行为如何交给同一个轮次组合器。

高频误区：用第二套普通攻击时钟模拟强力击；给纯装填或等待伪造攻击释放/攻回；根据运行时伤害类型反推行动方式。

## 2. 时序、选择与绑定

1. 按[时序取证](../../../../docs/architecture/content.md#行动时序取证)确认实际能力配置、动画绑定、触发点、倍率、前后摇、中断及作用域；分别记录执行占用、冷却、持续时间、资源消耗，按证据处理选敌失败与支付边界。
2. 标明锁定、各 RELEASE/OUTPUT 触发、资源接收及结束的实际先后。锁定后应用真实接收/复验策略；确有跳跃、重选或动态模式时声明其独立资格和时点。
3. 独立施法与 Skill 相互终结时使用精确 ActivationRef/ExecutionRef。启动失败时取消原轮，消费和结束回调按原身份收尾。
4. 取消、替换或同步结算后，只从最新 BattleState 重读后继依赖的实时事实，保留已确定的样本。继续原轮时用原 Ref 区分 ACTIVE 和 ENDING。独立弹道按自身命中条件结算，无需原轮仍在执行。
5. 明确弹道的寿命、命中、返回、消除、停止与超时。逻辑 Projectile ID 使用实际发射键，来源采样和回退按 [Projectile 命中](../../../../docs/architecture/projectile.md#7-命中与内容状态)。

**范例**：[极光 s2.ts](../../../../packages/battle/src/content/operators/defender/duelist/aurora/s2.ts) 将激活、开场和弹药消耗/耗尽检查组织在技能内；[回环射手 projectile.ts](../../../../packages/battle/src/content/operators/sniper/loopshooter/projectile.ts) 展示独立弹道身份、终结和来源读回边界。

高频误区：锁定失败后默认重新完整索敌；将当前任意激活当成原轮；延长 Action 占用替代资源或在途门禁、把普通追踪回退当作所有独立输出的规则。

## 3. 输出请求与命中上下文

1. 按[请求分类](../../../../docs/architecture/resource.md#请求分类)区分伤害、生命流失（`LOSS`）、治疗与有符号 HP 调整。根据实际行动和输出确定攻击方式、来源、归属、威力采样时点、HIT 许可及公式豁免。
2. 为普通攻击保留其真实攻击轮命中样本；独立输出使用自身上下文。治疗明确区分选敌与接收：

| 情形 | 要点 |
| --- | --- |
| 纯治疗 Action | **`applyWay: "NONE"`、`hitType: null`**。弹道是运输；多模式伤疗按各实际 Action/输出分类。 |
| 普通物理/法术攻击 | 按真实方式与类型构造请求，轮级命中样本沿输出传递 `roundHit(self.state.round)`，弹跳/多目标共享实际轮级事实。 |
| 独立 DOT、反伤、自损、元素爆发等 | 依据自身资源性质、来源及作用方式；不属于攻击轮时显式 `attackHit: null`，是否绑定该轮依证据。 |
| 明确目标的 Healing | **healFree 只限制普通 HP 治疗选择，不是接收免疫**。落点重选、后续跳跃与附件准入按实际资格，已绑定的直接结算与附着后周期治疗按接收契约。 |

3. 普通伤害用 `deal`，普通治疗用 `heal`。需要指定公式来源、排除 Hook 或插入业务时，按 [Formula → Output → Apply](../../../../docs/architecture/resource.md#公式输出与应用) 组合所需阶段。
4. 来源修改公式算出的输出量用 `sourceOutput`，修改目标处理后的待提交量用 `settling`。Apply 中目标 `receiving` 和来源 `settling` 依次分轮派发，优先级只在各自轮内有效。EP 治疗跳过 `receiving`。取消与固定数值见[接收契约](../../../../docs/architecture/resource.md#接收工作值数值固定与取消)。
5. 跨[生命减少提交前后](../../../../docs/architecture/vitality.md#hp-减少提交前后)等待本笔结果时，核对同步嵌套提交能否误触后继。请求对象允许复用。

**范例**：[守望者 healing.ts](../../../../packages/battle/src/content/operators/medic/watchman/healing.ts) 的纯治疗 `applyWay` 与 `hitType` 配置（仅参考分类）、[深巡 talent.ts](../../../../packages/battle/src/content/operators/defender/sentry-protector/underflow/talent.ts) 的独立周期伤害与公式豁免、[近战普攻 createMeleeAttack](../../../../packages/battle/src/content/operators/common/attack.ts) 的轮级命中样本传递。

高频误区：每个输出重新抽攻击轮命中率；因弹道或治疗者部署位而使用 RANGED；在已绑定的直接/周期 Healing 接收阶段再次检查 healFree。

## 4. 组合和验收

1. 按实际机制在公共目录和分支 README 选择配方，区分运动与命中、接触与独立驻留、普通锁定与重新选链。现有配方不足时，可用合法 Definition 表达专属行为，公共扩展按[架构选择](../SKILL.md#3-架构选择与红线)处理。
2. 保留已证停止、来源、时钟等变化轴。L2 负责公共时序/消费/输出，L3 负责共有特性，L4 选个体特殊机制的最小代表场景，记录原生依据、项目取舍与未闭合边界。

**范例**：[替代攻击 L2](../../../../packages/battle/test/content/actions/replacement.test.js) 和[极光 L4](../../../../packages/battle/test/content/operators/defender/duelist/aurora.test.js)：公共合同与具体弹药、技能行为分别验收。

高频误区：由调用者越过公开契约接管配方的内部职责；为去重抹平真实语义，或为同一公共契约在各干员重复铺测试。
