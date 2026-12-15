# 中坚术师

## 分支特性与一级模组

- 基础（已实现）：普通攻击选择攻击范围内一个地空敌人，结算法术伤害（原表 `char_501_durin` 等、艾雅法拉实际攻击绑定）。`char_4227_gallus` 的部署数量豁免及长再部署是机械个体例外，不是分支默认。
- CCR-X（已实现）：固定法术抗性穿透 10 点（`uniequip_002_amgoat` 一级 `magic_resist_penetrate_fixed`），属于来源穿透属性而非减抗 Buff，来源失效时不继承。
- CCR-Y（已实现）：对精英／领袖敌人的攻击可回复 1 SP（`uniequip_003_amgoat`、`uniequip_002_qanik` 的 `sp`；夜魔 `uniequip_002_nightm` 以隐藏天赋表达）。实际艾雅法拉绑定在来源伤害计算阶段，每次符合身份的计算独立响应，接收拒绝亦可触发，但仍受技力回复资格限制；不同技能的实际触发次数依各自输出路径。
- CCR-Δ（逻各斯专属）：按已接收的正法伤工作值乘 `ep_damage_ratio=0.08` 追加凋亡损伤，独立于天赋弹的元素 HP 伤害。详见[逻各斯](logos.md)。
- 依据：[Case 40](../../../../research/cases/40-eyjafjalla.md)、[Case 90](../../../../research/cases/90-core-caster-winds-and-spells.md)、[Case 38](../../../../research/cases/38-damage-classification-and-permissions.md) 固定穿透、[Case 27](../../../../research/cases/27-attack-additions-and-damage-events.md) EP 与 HP 独立结算。

## 共享程序与边界

- [attack.ts](../../../../../packages/battle/src/content/operators/caster/core-caster/attack.ts) 按当前范围、地空层与普通伤害资格取得候选。普攻按仇恨选取。阿米娅、霍尔海雅的 S2 共用随机连射，每轮一次法术命中判定，每发独立从最新候选中抽取。两个攻击根的动画键均为空，首发按显式前摇和当前攻击周期取较短值，续发每次独立等待，按[固定等待规则](../../../../research/cases/07-action-timing-and-animation.md#L223)就近取整，半整数取偶且至少 1 Tick。各自处理发弹、附件和伤害。
- [module.ts](../../../../../packages/battle/src/content/operators/caster/core-caster/module.ts) 的 `fixedResistancePenetration` 在 Unit 入场时登记 CCR-X 固定法穿属性加算贡献，弹道不携带独立穿透参数。
- [module.ts](../../../../../packages/battle/src/content/operators/caster/core-caster/module.ts) 的 `eliteHitSp` 提供 CCR-Y 身份判断及回复 Hook，当前直接使用来源公式阶段，不另设实际扣血或普攻标记门禁。未接入的 Y 个体应核对实际绑定（包括技能路径），不能仅按公示普攻击中描述增删门禁。
- 个体管理攻击时序、在途快照、技能附加伤害与专属模组。逻各斯 S2 持续锁定和霍尔海雅 S3 的平行弹道各自选取目标。

## 已接入干员

- [艾雅法拉](eyjafjalla.md)：CCR-X／Y 和三技能。
- [阿米娅](amiya.md)　情绪吸收、精神爆发与奇美拉撤退。
- [霍尔海雅](hoolheyak.md)　浮空、失重与旋风。
- [逻各斯](logos.md)　咒文、锁定与弹道控制。

## 分支验收

- [core-caster.test.js](../../../../../packages/battle/test/content/operators/caster/core-caster/core-caster.test.js)：CCR-X 普通弹道固定法穿、CCR-Y 普通／精英／领袖身份差异及接收拒绝的回技。
