# 寒檀

## 支持范围

- `char_341_sntlla` 普通战斗全部合法养成、潜能，两技能 1–10 级及 SPC-Y（`uniequip_002_sntlla`）三级。
- [分支契约](README.md) · [寒檀验收](../../../../../packages/battle/test/content/operators/caster/splash-caster/santalla.test.js) · [Case 91](../../../../research/cases/91-dusk-freeling-and-santalla-ice.md)

## 关键机制与依据

- 普攻按 87 帧动作第 15 帧释放，地空即时法术溅射半径 1.1。迅捷打击·γ型直接使用公共 `createQuickAttack`，保留原普攻。[能力与模组](../../../../research/evidence/b5-splash-caster-20261211/prefabs.json)
- 生于冰寒精一解锁，每次部署满 20 秒获得攻击加成与标准抵抗。Y 各级减费 8，二级起改为 15 秒并提高攻击加成，潜五再加 3 个百分点。[天赋事件](../../../../research/evidence/b5-splash-caster-20261211/holder.json)
- 女巫之泪可空开，持续 15 秒，基础间隔减 2.4 秒。每次激活从左条带开始，按部署朝向左、右、中轮转，只在当前条带的地图内格等概率取一点。空条带此次失败，下一次尝试推进到下一条带。[范围](../../../../research/evidence/b5-splash-caster-20261211/ranges.json) · [轮转](../../../../research/evidence/b5-splash-caster-20261211/native.json)
- 每颗冰凌独立采样一次攻击命中。定点停驻 18 Tick 后选半径 1.5 的地空敌人，先施加 1 秒寒冷再结算法伤。第二次寒冷可先触发冻结，改变本笔法抗。[弹体与选择器](../../../../research/evidence/b5-splash-caster-20261211/prefabs.json)

## 取舍与未核实项

- 按[动画映射](../../../../research/evidence/b5-splash-caster-20261211/animation.json)与能力绑定，15/30/10 帧通道表现独立于零前摇发射。逻辑弹体直接放到格心计时。
- 已发冰凌独立于技能与来源的寿命。来源仍可读时逐笔取实时攻击力，注销后按发射攻击力和发射阵营选择、结算。[攻击轮政策](../../../../research/cases/38-damage-classification-and-permissions.md)
