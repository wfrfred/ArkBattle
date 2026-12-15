# 魔王

## 支持范围

支持 `char_4134_cetsyr` 常规养成、全潜能、三技能 1–10 级及 BAR-X（`uniequip_002_cetsyr`）三级。微尘使用四种实际投射物，不产生召唤牌。共性见[吟游者](README.md)，个体验收见[魔王测试](../../../../../packages/battle/test/content/operators/supporter/bard/civilight-eterna.test.js)。

## 关键机制与依据

- 过往尘埃的三枚微尘等分相角，逆时针环绕，独立推进位置和冷却。友方命中按来源排除已有六秒强化的干员，禁疗不影响接触。特性等满一秒才首次采样，仅同源强化参与。BAR-X 二三级同时强化倍率，标记生效时另按当时攻击做一次普通治疗，受禁疗选择限制。[原表](../../../../research/evidence/b6-bard-20261211/tables.json) · [强化模板](../../../../research/evidence/b6-bard-20261211/holder.json)
- 魔王残响依赖本体实际在场。全场友方普通受击时核对来源的 `sarkaz` 标签，真伤也可减免，离场撤销。[GlobalAuraAbility](../../../../research/evidence/b6-bard-20261211/prefabs.json)
- S1 往昔萦绕身旁自动开启，提升回复率，重发三枚单独冷却三秒的微尘，同源排除时长不变。[Case 98](../../../../research/cases/98-bard-inspiration-seaborn-and-dust.md#魔王的轨道伤害与生命重分配)
- S2 明日渺远不及给予攻击鼓舞。六枚攻击微尘从半径 1 向 2 推进，忽略迷彩，碰撞地空敌人造成真伤。本人所有 HP 伤害输出均对该笔目标施加标准束缚，无需实际扣血。结束重发三枚并收径。授予鼓舞期间若本次激活已结束，保留结束时恢复的普通微尘。[输出与切换模板](../../../../research/evidence/b6-bard-20261211/holder.json) · [投射物配置](../../../../research/evidence/b6-bard-20261211/prefabs.json)
- S3 编织重构现世扩至 21 格，提升回复率，改发接触后继续生效的微尘。先给其他合格友方生命上限鼓舞，再立即及每两秒按总生命与总上限之比重新分配。含自身及禁疗单位，按各自上限求有符号差值，保留调整接收和归零规则，不产生普通伤疗事件。[Case 98](../../../../research/cases/98-bard-inspiration-seaborn-and-dust.md) · [资源协议](../../../../architecture/resource.md)

## 取舍与未核实项

以单位二维中心和[半径 0.4 的碰撞圆](../../../../research/evidence/b6-bard-20261211/geometry.json)建模，初相从正横轴起算。S2 按投射物 `CoolDownAfterHitBehaviour` 的两秒冷却和远程攻击能力处理。未复刻骨骼挂点和同帧协程顺序。三技能均未启用支付前 Begin，[动画](../../../../research/evidence/b6-bard-20261211/animations.json)不推迟生效。
