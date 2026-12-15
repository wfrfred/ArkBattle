# 异客

## 支持范围

- `char_472_pasngr` 的普通战斗、全部合法养成、三技能 1–10 级、双天赋及 CHA-X／Y（`uniequip_002_pasngr`／`uniequip_003_pasngr`）各三级。RA-α（`uniequip_004_pasngr`）只计面板。雷暴是独立弹体，无专属召唤物。
- 验收见[链术师分支](../../../../../packages/battle/test/content/operators/caster/chain-caster/chain-caster.test.js)与[个人场景](../../../../../packages/battle/test/content/operators/caster/chain-caster/passenger.test.js)。机制总览见 [Case 93](../../../../research/cases/93-passenger-storm-and-chain.md)。

## 关键机制与依据

- 普攻、S1、S2 均按[分支追踪弹](README.md)发射，速度 15，等待弹道结束。每轮只采一次法术命中。普攻和 S1 的 Attack 原长 70 帧，释放点 13 帧，S2 的 Skill2 为 40／3 帧。[实际能力与弹体](../../../../research/evidence/b5-chain-caster-20261211/prefabs.json) · [正背面时序](../../../../research/evidence/b5-chain-caster-20261211/animation.json)
- **电能之触**自动替代下一次普攻，锁定目标在释放前失效时取消并返还费用。四段上限和 1.5 秒停顿取 `pasngr_s_1.*`，模组只覆写该技能的跳跃倍率。[各级黑板](../../../../research/evidence/b5-chain-caster-20261211/tables.json)
- **电磁视界**可无目标手动开启。切换攻击形态时中断旧轮，射程前伸一格，增加攻击力并按 `base_attack_time` 调整基础间隔，五段共用当轮命中。结束时撤销三项贡献。
- **辉煌裂片**可存两发。起手按 x-3 内当前绝对生命最高的地空敌人定位，正／背面 36／30 帧，均在第 8 帧按目标当时所在格建弹，失效时沿用起手输入格。行动不等雷暴结束。[定位路径](../../../../research/evidence/b5-chain-caster-20261211/native.json)
- 每区每隔 0.5 秒在 x-1 内随机选一人作首段，四秒共八次，空轮跳过。后继可跳出区域，每轮含首段共四人，重新计算名单及倍率。每区固定建弹攻击力和施放轮命中样本，保留来源、实时穿透及目标端公式，跳过普通来源公式。每区独立监听施放者离场，即使已清除孤卒也会同步回收，弹体结束时仅向仍在场的来源撤销监听。[缓存弹](../../../../research/cases/38-damage-classification-and-permissions.md) · [选择范围](../../../../research/evidence/b5-chain-caster-20261211/geometry.json)
- **机理分析**在每段伤害前按受者当前血线判定，含等号。标记按来源独立竞争，首笔即生效，跌破门槛仍保留至到期。仅放大同一来源的伤害。Y2／3 改时长和倍率，Y3 下调门槛至 70%。[天赋模板](../../../../research/evidence/b5-chain-caster-20261211/holder.json)
- **孤卒**每 0.2 秒检查自身与四邻格。没有在场 Enemy 类敌人时获得攻击力，X2／3 同时提升自然技力回复速度。敌对角色类装置不计入。[天赋与模组](../../../../research/cases/93-passenger-storm-and-chain.md#天赋与模组)

## 取舍与未核实项

- S3 请求时无目标不支付，支付后因无目标而启动失败时返还本次费用。等血量按普通仇恨解平，范围沿用项目二维命中体。定格弹用世界 Tick 推进，第四秒先结算末次脉冲再到期。原生同帧细节未经实机核验。
- 生息演算的环境伤害、开雾、模式增益和定点雷击不进入普通战斗。[模式边界与证据](../../../../research/cases/93-passenger-storm-and-chain.md#生息演算-ra-α)
