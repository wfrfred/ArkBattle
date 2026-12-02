# 泡泡（`char_381_bubble`）

## 支持范围

- 支持所有合法养成下的普攻、尖刺盾、S1 防御力强化·β型、S2 挨打及 X 模组 `uniequip_002_bubble` 各级。非本模组或不满足解锁条件的配置拒绝。
- 入口：[参数和单位](../../../../../src/content/operators/defender/protector/bubble)；[验收](../../../../../test/content/operators/defender/protector/bubble.test.js)。

## 关键机制与依据

- **尖刺盾不是扣血成功通知。** 本机角色表 `char_381_bubble` 给出 5 秒、精一 -5%／精二 -8%／X2 -10%／X3 -12%。原表 `battle/buff_template_data.json` 的 `bubble_t_1` 在 `ON_TAKE_DAMAGE` 先验证伤害来源：敌方、DEFAULT 受选类别、全运动方式、不忽略受选限制，再安装 `bubble_t_1[atk_down]`。ATK 使用 FINAL_SCALER；同名 DEFAULT 组覆盖，不因重复攻击叠乘，来源不分组，也不随泡泡离场清理。
- **S2 反击与天赋的资格不同。** 本机技能 Prefab `battle/prefabs/[uc]skills.ab` 根 `skchr_bubble_2` 给 `bubble_s_2[switch]` 配置 DISARMED 以及 DEF、taunt 修正，另安装 `bubble_s_2[inverse]`。原表同名模板的 `ON_TAKE_DAMAGE` 为 IsDamage → 来源阵营 ENEMY → DamageViaAttr，直接对伤害来源造成泡泡当前 DEF × `atk_scale` 的物理 NORMAL／NONE 伤害，允许 HIT 回复。不复验普通索敌，也不再读取攻击力；按 [Case38 §6](../../../../research/cases/38-damage-classification-and-permissions.md#6-公式入口与缓存输入) 的 DamageViaAttr 计算政策保留来源身份和目标公式、跳过来源 Formula Hook。
- **抵挡后的受击仍可响应。** 两个模板都无取消过滤；普通 `ON_TAKE_DAMAGE` 全链及取消后 Event10 依据见 [Case38 §11](../../../../research/cases/38-damage-classification-and-permissions.md#11-接收前置普通-hit-与伤判)。因此项目在目标 HP Receiving 阶段响应非 LOSS 的普通伤害，包括已经被普通护盾抵挡的伤害；不要求实际扣血。天赋和反击均不针对己方伤害来源。现有敌方反伤例 `enemy_izdoc_damage`／`enemy_dysuib_inverse_damage[buff]` 为无来源返回，`enemy_xbtor_s` 则跳过普通 Modifier 接收，故不能以这些实例推导通用反伤递归锁。
- **技能和模组。** S1 只加 DEF；S2 安装标准缴械并随 Activation 结束清理，DEF、嘲讽及反击同时撤销，不把缴械替换成眩晕。X 模组只在实际阻挡至少一个目标时增加 DEF 20%（原表 `battle_equip_table` 及 [PRTS](https://prts.wiki/w/泡泡)）。各 DEF 直接乘算贡献相加。

## 取舍与未核实项

- `charpack/char_381_bubble.ab` Default/Attack 的 MeleeAttack 配置 `_preDelay=0`、`_maxAnimScale=2`、等待攻击事件；`chararts/char_381_bubble.ab` DefaultSkin 的 30 帧 Attack 在第 11 帧释放，按项目逻辑时间与二维索敌实现。技能模式切换不额外模拟表现动画。
- 反击后续接最新战斗状态，敌方反伤的其他特殊模板与 XLua 运行分支未穷尽，不另造统一反伤禁令。
