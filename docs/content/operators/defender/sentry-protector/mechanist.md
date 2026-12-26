# 机械师（Mechanist）

## 支持范围

- [装配](../../../../../packages/battle/src/content/operators/defender/sentry-protector/mechanist/unit.ts)与[参数](../../../../../packages/battle/src/content/operators/defender/sentry-protector/mechanist/parameters.ts)覆盖 `char_4230_mcnist` 普通战斗的合法养成、潜能、双天赋、三个技能 1–10 级和专属召唤物 `token_10069_mcnist_mcgraf`。普攻沿用[哨戒铁卫](README.md)的单体物理射击。
- SO-α（`uniequip_002_mcnist`）1–3 级应用面板。所有行为条目受 `validInMapTag=rogue_6` 限制，普通战斗不启用阻挡增伤、召唤物无限期和再生屏障。见[原表](../../../../research/evidence/b3-sentry-protector-20261211/tables.json)。
- [个人验收](../../../../../packages/battle/test/content/operators/defender/sentry-protector/mechanist.test.js)覆盖持久卡与超时、超额抵挡、弹道重选、同步反伤、停技残盾、冲锋落格与失败清理、阻挡并集和十字爆炸。

## 关键机制与依据

- **结构性原理**。精一解锁[专属 UNIQUE 卡](../../../../../packages/battle/src/content/operators/defender/sentry-protector/mechanist/summons/unit.ts)。普通编队开局登记一份库存，主人在场时才可选，再部署不重置库存和冷却。低地选向，10 费、零部署位、挡三、禁疗、无返费。普通形态和冲锋落地后均为独立近战物理普攻，45 帧动作按能力前摇 21 帧释放。精一／精二 20／30 秒后撤退，主人离场也结束该次召唤。库存随撤退或死亡归还，40 秒冷却随同一张牌保留。依据[Token 与 MeleeAttack](../../../../research/evidence/b3-sentry-protector-20261211/prefabs.json)及 #6383。
- **生命方程**。精二起双方入场各采样自身最大生命的 30%（潜能五起 40%）。[超额后继](../../../../../packages/battle/src/content/operators/defender/sentry-protector/mechanist/barrier.ts)紧随标准屏障，按本笔接收权限尝试取消最后一份相关屏障的溢出。天赋查宿主与主从配对来源，S2 查宿主与技能来源。无关来源不参与余额判断。见 [Case 74](../../../../research/cases/74-sentry-shield-facing-and-rush.md) 和 [Holder #6391、6393](../../../../research/evidence/b3-sentry-protector-20261211/holder.json)。
- **时序**。普攻及 S2 动作总长／释放帧为 36／13，S1 为 54／30，S3 为 90／13，动画缩放上限为 1。S1、S3 在基础间隔上增加 1.3、2.3 秒。S1 默认骨架无独立开场，S2、S3 各有 8 帧开场，可无目标启动。见[动画绑定](../../../../research/evidence/b3-sentry-protector-20261211/animation.json)及实际能力组件。
- **[S1 聚类分析](../../../../../packages/battle/src/content/operators/defender/sentry-protector/mechanist/s1.ts)**。攻回自动，可手停。释放前重选并优先自身阻挡目标，释放扣一发，末发随行动收尾。弹速 20，途中无伤害。抵达即开始每 0.2 秒重选半径 1.1 的地空敌人，忽略迷彩，五次物伤共用本轮命中，驻留 1.3 秒。依据 `skchr_mcnist_1`、SelectorHitBehaviour 和[周期方法窗口](../../../../research/evidence/b3-sentry-protector-20261211/native.json)。
- **[S2 协防术式](../../../../../packages/battle/src/content/operators/defender/sentry-protector/mechanist/s2.ts)**。自回手动，开技替换双方旧技能盾，技能中手动部署也获盾。双方各持自身最大生命 10% 的屏障，共享本次激活弹药。破盾时以受益者为中心对半径 1.5 内敌人造成机械师攻击力两倍法伤并施加战栗。反击期间仅破盾宿主尝试抵挡嵌套伤害，随后解除保护、扣弹并补盾。普通射击与清洗不扣弹。末弹补盾后结束，手停或结束留下的盾只挡伤。依据 `skchr_mcnist_2` 与 #6385、6391–6392。
- **[S3 工程学十字星](../../../../../packages/battle/src/content/operators/defender/sentry-protector/mechanist/s3/index.ts)**。自回手动，持续 40 秒。优先攻击机械师自身阻挡的合法敌人，包括身后范围外目标。没有合格阻挡目标时，从常规地空范围与结构性原理实际阻挡的合法敌人并集中按仇恨选一。释放时固定目标格中心，0.8 秒后以 `x-6` 碰撞重选，忽略迷彩，共用本轮法术命中。依据 [S3 的 Combat 与 Attack 绑定](../../../../research/evidence/b3-sentry-protector-20261211/prefabs.json)、[Case 33](../../../../research/cases/33-targeting-and-targetable-pipeline.md) 和 Case 74。
- **[冲锋](../../../../../packages/battle/src/content/operators/defender/sentry-protector/mechanist/s3/rush.ts)**。开技已有召唤物或期间手动部署时触发。沿部署方向在 `4-1` 内预选停格，隐藏卡牌并停表，旧单位死亡。六种弹道的 `_delayToStart` 均为 0.25 秒。按[弹道时钟](../../../../architecture/projectile.md#5-时间推进)，常速等待 8 Tick 后以每秒 20 格前进，四格在发射后第 14 Tick 抵达。停止处半径 1.5 造成机械师攻击力三倍物伤。见 Case 74 与 #6377–6379、6385–6390。
- **落地与入场**。从停格回扫至原格，以归还库存免费投放，保留部署方向和面向。投放前和新单位入场时均核对发射时的主人 Unit。若主人在 [`beforeDeploy`](../../../../architecture/deployment.md) 中离场，新单位立即撤退并归还库存。同卡重部署的主人不能接手。成功时先绑定主人和撤退期限，再获得禁疗和入场盾，不递归冲锋。周围半径 1.5 的标准[虚弱](../../../../../packages/battle/src/content/operators/defender/sentry-protector/mechanist/s3/weaken.ts)从 50% 每秒衰减 2.5 个百分点。

## 取舍与未核实项

- 按[项目政策](../../../../architecture/semantics.md#已确认的项目政策)使用二维命中模型。独立反击与冲锋的攻击轮命中为空。弹道来源失效时沿用发射威力和原击杀归属，失效主人不能接回冲锋召唤物。
- 冲锋初选按地面敌人所在格、高台及地图通行条件处理，落地按当前低地、可步行、部署条件和占格回扫。无格、主人失效、投放遭拒或弹道异常终止时恢复普通卡牌供给，保留冷却。[原生窗口 #103888](../../../../research/evidence/b3-sentry-protector-20261211/native.json) 可见读取 `tileKey`，未列出排除键。[地图装配](../../../../../packages/battle/src/content/level/map.ts) 将多种普通地块合并为同一地形，未逐键映射该排除规则。未作客户端实机复验。
