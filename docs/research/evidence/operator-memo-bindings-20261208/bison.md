# bison 原有配置定位

来源：`a68af5e5:docs/content/operators/defender/protector/bison.md`。以下为该版本备忘中的配置定位摘录；链接随迁移调整，未重新读取客户端或补造证据。

- 已归档[组件](../targeting-pipeline-20261109/content/selected-prefabs.json)：天赋 `-7800185517523478996` 绑定 AuraAbility，Validator `6867702154127136300` 为默认受选类别、同阵营、双层、职业掩码513；S2 Aura `-1505442745025734121` 的 Validator `6442037334192708119` 无职业要求，自身被切至 mode 1 且获得防御、嘲讽加值，其他受众获得防御乘算。S2 停止攻击是自身模式，不借用缴械异常，范围清空。
- 2026-12-08 补核：普通天赋与 X3 的 Validator 均为 `TargetValidator`（掩码 513／639），`AuraAbility.VerifyTarget #95039` 委托该校验器；`TargetValidator.Validate #77918` 向 `TargetOptions.VerifyTarget #77298` 传入 `checkExtraProfession=false`，与[炎息的同类校验](../eyjafjalla-20261129/talents/README.md)一致。`_VerifyAdvanced #77304` 在基础职业失败且该开关为 false 时拒绝，不读取额外职业。结论限已核实的静态 native 路径，未验证活跃 XLua。
- 光环按来源、目标和效果作用域组合；已附加的效果按当前资格与范围决定是否生效，失格受众在下一次逐 tick 刷新时清理，新增受众在入场或下一次刷新时附加，来源退场或技能结束时清理；普通受选限制仍生效。普通攻击采用阻挡优先的近战流程，前后模型 Attack 时长 35 帧、OnAttack 16 帧（本地 Spine 资产清单 `chars.char_325_bison.spine`）。
- 本机 11-24 客户端 `charpack/char_325_bison.9420f0.ab` 的普通 MeleeAttack（PathID -3490633355666008532）为 `_maxAnimScale=1.1`，不沿用其他铁卫的倍率上限 2。
