# 幽灵鲨

## 支持范围

支持普通战斗 E0–E2、所有合法等级／潜能／信赖、两技能、无模组及 CEN-X 1–3 级；不含卫戍专用政策。

验收：天赋与模组阶段、S2 连续致命伤害及流失、自然恢复、技能结束后的眩晕及死亡、阻挡倍率逐目标读取及伙伴增伤清理。

## 关键机制与依据

- 原表 `char_143_ghost`、`skcom_atk_up[3]`、`skchr_ghost_2`、`uniequip_002_ghost` 与 [PRTS·幽灵鲨](https://prts.wiki/w/幽灵鲨) 核对：普攻上限为有效阻挡数且不低于1，先取自身阻挡单位，其余不比较仇恨，按出现顺序；天赋改变最大生命与百分比自然回复。[普通攻击组件归档](../../../../research/evidence/unit-audit-20261110/control-terrain/components.json) 的 MeleeAttack 绑定及本地 Spine 资产清单 `chars.char_143_ghost.spine` 的 Attack/Attack_Down 30帧、OnAttack 13帧。
- S2 的生命下限属于 HP 应用阶段，不取消伤害。依据[特殊生命](../../../../research/cases/11-damage-apply-and-hp-application.md)与项目 [Vitality](../../../../architecture/vitality.md) 的 HP 提交干预契约，技能期间使用 lossCommitting 保留至少1HP（负生命容量存在时同时保留余量），结束清除干预并单独安装原有标准眩晕10秒；无额外不死状态机。
- 模组 X1 起，由 `centurion/module.ts` 在每次伤害计算时对被阻挡或正在阻挡其他单位的目标应用攻击倍率1.1，不要求被自身阻挡。X2/3 在场期间向带 `abyssal` 势力组标记的我方干员提供伤害输出倍率1.03/1.05；非伤害的流失不当作普通伤害输出。作用域随来源退场结束，也支持迟到的同势力干员。

## 取舍与未核实项

- 沿用项目引擎基线，支持边界及本次机制依据见上文。
