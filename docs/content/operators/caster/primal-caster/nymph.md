# 妮芙

## 支持范围

- [本源术师](README.md) `char_4146_nymph`，普通战斗全养成与潜能，S1～S3 各十阶、两项天赋、PRI-X（`uniequip_002_nymph`）和 PRI-Y（`uniequip_003_nymph`）各三级。参数取[固定原表](../../../../research/evidence/b5-primal-caster-20261211/tables.json)。
- [妮芙验收](../../../../../packages/battle/test/content/operators/caster/primal-caster/nymph.test.js)覆盖个人效果，[分支验收](../../../../../packages/battle/test/content/operators/caster/primal-caster/primal-caster.test.js)覆盖两种一级模组及损伤换算。

## 关键机制与依据

- **失魂**在来源伤害事件 61 登记一次性监听，此时目标已接收，HP 尚未写回。3 帧后查凋亡恢复及同源产物，符合条件立即按当前攻击力造成元素 HP 伤害，随后每秒一跳。不同妮芙独立，同源按 `element_atk_scale` 取强。恢复结束或妮芙离场一并清理。见 [Case 27](../../../../research/cases/27-attack-additions-and-damage-events.md) 和 [天赋模板](../../../../research/evidence/b5-primal-caster-20261211/holder.json)。
- **窥心钥**在敌人开始凋亡恢复时按当前攻击范围叠加攻击力，走入范围不补层。PRI-X 二、三级改为全图，满十层额外加攻速，潜五上限提升至十二层时攻速门槛保持十层。见 `nymph_t_2`、`nymph_e_002_t_2` 事件 69 和[光环组件](../../../../research/evidence/b5-primal-caster-20261211/prefabs.json)。
- **笞心击**提升攻击力，弹道命中时技能仍生效且目标已在凋亡恢复中，先打 BUFF 元素 HP，再打法伤。成功接收的法伤按工作值转凋亡损伤。本次刚触发爆发可接上失魂，前置附伤不补发。见 [Case 89](../../../../research/cases/89-primal-caster-paralysis-and-damage-bases.md)。
- **怵然震爆**须有目标，充能按技能等级。33 帧动作在第 8 帧发一弹，第 14 帧的动画事件不重复发射。抵达先对非干员、非召唤物、非装置的路线单位施加[恐惧](../../../../research/cases/13-route-and-movement-timing.md)，再打法伤。停留 0.33 秒后在抵达位置按[半径 1.5](../../../../research/evidence/b5-primal-caster-20261211/geometry.json)溅射，可再次打到主目标，溅射无恐惧。来源失效停弹。
- 两击各自在法伤成功后按 HP 实扣换算凋亡损伤，再查凋亡恢复并尝试强化失魂。强化模板固定每秒一跳，依赖原父项 `nymph_t_1`。PRI-Y 二、三级已替换为 `nymph_e_003_t_1`，原父项查找失败，延迟监听生成的普通失魂改为每 0.8／0.7 秒一跳。见[强化与派生节点](../../../../research/evidence/b5-primal-caster-20261211/holder.json)。
- **心防溃决**开场 8 帧后扩大范围至 3-3，提高攻击与攻速。双目标分别发弹，命中时各查凋亡恢复。普通目标承受法伤，凋亡目标先走零倍率法伤，再无条件接 BUFF 远程元素 HP，无损伤转换。见[技能组件](../../../../research/evidence/b5-primal-caster-20261211/prefabs.json)和[动作事件](../../../../research/evidence/b5-primal-caster-20261211/animations.json)。

## 取舍与未核实项

- 普攻、S1、S3 均按 48 帧动作、第 16 帧释放及攻速缩放，弹速 10。沿用普通追踪弹的命中时取值及来源丢失时的发射快照。S2 速度同为 10，抵达后固定落点，保留原轮命中样本。
- 窥心钥按事件当下的地空、受选和范围资格判定。失魂的父天赋按部署期固定装配处理。S2 强化仅接续未击杀且仍存活的原实例，当前 [Core 支持范围](../../../../architecture/semantics.md)不含真零血重生。依据[本批静态证据](../../../../research/evidence/b5-primal-caster-20261211/README.md)，未验证运行时热更。
