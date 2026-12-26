# 涤火杰西卡（Jessica the Liberated）

## 支持范围

- [干员装配](../../../../../packages/battle/src/content/operators/defender/sentry-protector/jessica-the-liberated/unit.ts)支持普通战斗下 `char_1034_jesca2` 全部合法养成、天赋潜能档、三个技能 1–10 级、无模组及 SPT-X/Y 各三级。普通编队开局登记机动盾牌，初始库存一份，主人在场时才可选，再部署不重置库存和冷却，无独立编队效果。
- [个体验收](../../../../../packages/battle/test/content/operators/defender/sentry-protector/jessica-the-liberated.test.js)覆盖盾牌部署与回收、转向与防御、蓄能释放、技能射程和炮弹。普攻与模组共性见[哨戒铁卫](README.md)。

## 关键机制与依据

- **灵活应变**　`token_10032_jesca2_jckshd` 是主人专属的 UNIQUE 牌，低地四邻、无选向、5 费、零部署位。盾挡二、嘲讽 +1、禁疗、无普攻。入场时保存主人部署方向与面向并转向盾，离场恢复。持盾期间固定 b-1 为自身和背后一格的普通友军加防，允许孤立。主人退场召回当次盾，重新上场沿用原牌。开技与部署同步发生时，同一次激活只强化该盾一次。见 [Case 74](../../../../research/cases/74-sentry-shield-facing-and-rush.md) 和 [Holder #4991–4996](../../../../research/evidence/b3-sentry-protector-20261211/holder.json)。
- **蓄能释放**　精二后，盾的伤害接收独立判定一次外部回技，不要求该笔允许普通受击回复。SPT-Y 二、三级在同次成功时累计缩短盾的归还冷却，主人拒收技力仍累计，下一次部署清零。见 [Holder #4990、#7289](../../../../research/evidence/b3-sentry-protector-20261211/holder.json)。
- **模组**　`uniequip_002_jesca2` 启用反隐，二、三级单独读取盾的生命、防御面板与时限。固定部署和背后覆盖范围不吃 `uniequip_003_jesca2` 的前向延伸。见[原表](../../../../research/evidence/b3-sentry-protector-20261211/tables.json)。
- **行动**　[实际组件](../../../../research/evidence/b3-sentry-protector-20261211/prefabs.json)与[动画绑定](../../../../research/evidence/b3-sentry-protector-20261211/animation.json)给出普通／S1、S2、S3 两种攻击的原长与释放帧，依次为 36/2、11/1、54/1，缩放上限为 1。三个开场分别为 10、5、10 帧，S2、S3 收招分别为 5、10 帧。
- **坚守阵线**　`skchr_jesca2_1` 自回自动，持续至离场。提高自身攻防，对在场及随后部署的自有盾加防并延长原寿命。使用独立 S1 追踪弹，保留普通选敌与前向延伸。见[技能与盾牌能力](../../../../research/evidence/b3-sentry-protector-20261211/prefabs.json)。
- **掩蔽护卫**　`skchr_jesca2_2` 自回手动，提升攻击、缩短基础间隔并获得标准物法闪避。攻击按当前部署方向旋转固定 2-5，单独跳过射程延伸。见 [Case 74 的范围例外](../../../../research/cases/74-sentry-shield-facing-and-rush.md#盾牌转向和-spt-y-的例外)。
- **饱和迸射**　`skchr_jesca2_3` 自回手动，可手停。提升自身攻防、盾防和基础攻击间隔。常规弹释放时扣弹，末弹在攻击完成或中断时结束技能。开技已有盾或技能中部署盾均能打断当前常规攻击并授予一份待发资格。控制期间可等待，炮弹启动时清标记，独立成轮、无需敌人、不扣常规弹。见 [Holder #4986–4988、#4993](../../../../research/evidence/b3-sentry-protector-20261211/holder.json)、[ExtraBomb 与 S3Attack](../../../../research/evidence/b3-sentry-protector-20261211/prefabs.json)及[事件枚举](../../../../research/evidence/b4-chain-medic-20261211/native.json)。
- **炮弹**　技能与 Y 的射程增量相加，常规弹和炮弹最远可至前方第四格。炮弹锁定正前最远有效格，以速度 5、半径 0.5 沿途接触地空敌人。首次合格接触或抵达后，半径 1.7 内重新选敌，忽略迷彩，施加标准晕眩并按当前攻击力造成物理伤害，整轮共享命中样本。见[炮弹选择器与爆炸 HitBehaviour](../../../../research/evidence/b3-sentry-protector-20261211/prefabs.json)。

## 取舍与未核实项

- 依[项目时空政策](../../../../architecture/semantics.md#已确认的项目政策)，转向以部署方向和水平面向表示，省略待机姿势的视觉延迟。收招用普攻恢复等待表达。盾超时与主人离场走强制撤退，按[卡牌回收规则](../../../../architecture/deployment.md)结算返费、库存和冷却。
- 爆炸在[弹道终结](../../../../architecture/projectile.md)时同步结算，来源已注销时使用发射样本，保留原击杀归属。未另行模拟特效挂点或实机帧内竞争。
