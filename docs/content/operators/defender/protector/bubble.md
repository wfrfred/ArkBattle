# 泡泡

## 支持范围

- `char_381_bubble`：普攻、尖刺盾、S1 防御力强化·β型、S2 挨打及 X 模组 `uniequip_002_bubble` 各级，拒绝其他模组或不满足解锁条件。S1 普通 DEF 增益，PRO-X 实际阻挡至少一目标时加 DEF，直接乘算贡献相加。
- 验收：[泡泡测试](../../../../../packages/battle/test/content/operators/defender/protector/bubble.test.js)、[铁卫共享机制](../../../../../packages/battle/test/content/operators/defender/protector/trait.test.js)。

## 关键机制与依据

- **天赋·尖刺盾**：不是扣血成功通知。在普通非 LOSS 受击的接收阶段对通过正常受选、敌方、DEFAULT 资格的伤害来源施加降攻，即使该次伤害已被普通盾挡。ATK FINAL_SCALER，同名 DEFAULT 组覆盖、不按来源分组、不随泡泡退场清除。依据原表 `char_381_bubble`、`buff_template_data.json` 的 `bubble_t_1`（ON_TAKE_DAMAGE）及 [Case 38 接收前置](../../../../research/cases/38-damage-classification-and-permissions.md#11-接收前置普通-hit-与伤判)。
- **S2·挨打**：标准缴械、DEF/嘲讽加值，并在普通受击（包括盾挡）对敌方伤害来源反击；直接用当前 DEF × 技能 `atk_scale` 结算物理 NORMAL／NONE 伤害，允许 HIT 回复，不复验普通索敌或读取 ATK，不走来源 Formula Hook 但保留来源身份及目标公式。随 Activation 结束撤销。依据 `skchr_bubble_2` Prefab 的 `bubble_s_2[switch]`、`bubble_s_2[inverse]`（ON_TAKE_DAMAGE→IsDamage→ENEMY→DamageViaAttr）及 [Case 38 公式入口](../../../../research/cases/38-damage-classification-and-permissions.md#6-公式入口与缓存输入)。

## 取舍与未核实项

- 本机 `charpack/char_381_bubble.ab` 的普通 MeleeAttack `_preDelay=0`、`_maxAnimScale=2`、等待攻击事件；`chararts/char_381_bubble.ab` 默认 Attack 30 帧、第 11 帧释放，沿用项目时序/索敌。技能不另模拟表现动画。
- 反击后续接最新战斗状态。敌方 `enemy_izdoc_damage`／`enemy_dysuib_inverse_damage[buff]` 为无来源返回，`enemy_xbtor_s` 跳过普通 Modifier 接收；未穷尽其他特化模板与 XLua，不能推导统一反伤递归锁。
