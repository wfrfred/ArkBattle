# 拜松

## 支持范围

支持普通战斗 E0–E2、所有合法等级／潜能／信赖和两技能、无模组及 PRO-X 1–3 级；不含卫戍专用政策。

验收：养成边界、不同职业接收、后来部署的目标、S1/S2 防御及嘲讽、停攻和恢复、来源退场与阻挡加防。

## 关键机制与依据

- 原表 `char_325_bison`、`skcom_def_up[3]`、`skchr_bison_2`、`uniequip_002_bison`；[PRTS·拜松](https://prts.wiki/w/拜松) 核对数值与后格／周围四格资格。天赋给自身固定防御加值，后格使用部署朝向；X3 扩展至八种基础职业，不匹配仅由额外职业满足条件的单位。X 特性在当前阻挡至少一敌时提供防御乘算。
- 已归档[组件](../../../../research/evidence/targeting-pipeline-20261109/content/selected-prefabs.json)：天赋 `-7800185517523478996` 绑定 AuraAbility，Validator `6867702154127136300` 为默认受选类别、同阵营、双层、职业掩码513；S2 Aura `-1505442745025734121` 的 Validator `6442037334192708119` 无职业要求，自身被切至 mode 1 且获得防御、嘲讽加值，其他受众获得防御乘算。S2 停止攻击是自身模式，不借用缴械异常，范围清空。
- 2026-12-08 补核：普通天赋与 X3 的 Validator 均为 `TargetValidator`（掩码 513／639），`AuraAbility.VerifyTarget #95039` 委托该校验器；`TargetValidator.Validate #77918` 向 `TargetOptions.VerifyTarget #77298` 传入 `checkExtraProfession=false`，与[炎息的同类校验](../../../../research/evidence/eyjafjalla-20261129/talents/README.md)一致。`_VerifyAdvanced #77304` 在基础职业失败且该开关为 false 时拒绝，不读取额外职业。结论限已核实的静态 native 路径，未验证活跃 XLua。
- 光环按来源、目标和效果作用域组合；已附加的效果按当前资格与范围决定是否生效，失格受众在下一次逐 tick 刷新时清理，新增受众在入场或下一次刷新时附加，来源退场或技能结束时清理；普通受选限制仍生效。普通攻击采用阻挡优先的近战流程，前后模型 Attack 时长 35 帧、OnAttack 16 帧（本地 Spine 资产清单 `chars.char_325_bison.spine`）。

- 本机 11-24 客户端 `charpack/char_325_bison.9420f0.ab` 的普通 MeleeAttack（PathID -3490633355666008532）为 `_maxAnimScale=1.1`，不沿用其他铁卫的倍率上限 2。

## 取舍与未核实项

- 沿用项目引擎基线，支持边界及本次机制依据见上文。
