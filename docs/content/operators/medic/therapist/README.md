# 医疗 · 疗养师

已接入[流明](lumen.md)。清流、锡兰、絮雨、诺威尔待接入。依据见 [Case 88](../../../../research/cases/88-lumen-resistable-healing.md)、[五人特性、范围与装备原表](../../../../research/evidence/b4-therapist-20261211/tables.json)和[实际能力绑定](../../../../research/evidence/b4-therapist-20261211/prefabs.json)。

- [普攻](../../../../../packages/battle/src/content/operators/medic/therapist/attack.ts)使用精零 3-3、精一开始 3-4 的实际攻击范围。流明从可治疗的地面 DEFAULT 友方中按缺血者生命比例升序取一，允许自己和高台，锁定后发追踪治疗弹。其余成员的弹道、时序待逐人核对。
- [特性与模组](../../../../../packages/battle/src/content/operators/medic/therapist/trait.ts)对每笔 HP 治疗输出单独检查以本人为中心、随部署方向旋转的固定 2-3 近区。区内全量，区外乘原表 heal_scale（基础 0.8）。向右时 (2,0) 全量、(2,1) 衰减。技能扩大选择范围不会扩大近区。
- WAH-X（流明、絮雨、锡兰）保留衰减，常驻本人普通抵抗和仇恨等级 −1。锡兰的独立常驻模板待接入时装配。WAH-Y（流明、清流、诺威尔）覆盖远区倍率为 1。升级天赋由个人负责。当前无 Δ。

[L3 分支验收](../../../../../packages/battle/test/content/operators/medic/therapist/therapist.test.js)
