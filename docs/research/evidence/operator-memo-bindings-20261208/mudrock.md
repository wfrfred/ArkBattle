# mudrock 原有配置定位

来源：`a68af5e5:docs/content/operators/defender/juggernaut/mudrock.md`。以下为该版本备忘中未独立归档的定位摘录，保留当时配置、来源身份及已确认语义；链接随迁移调整，未重新读取客户端、未补造指纹。

- **S3 闭锁。** 原表 `skchr_mudrok_3` 为自然回复、手动发动，前10秒闭锁、后20秒强化。[PRTS](https://prts.wiki/w/泥岩#技能)与本机资源 `battle/prefabs/[uc]skills.9ad938.ab`（SHA-256 `7446dd7126fe46e427768c291da9e4e91ae21249d06002dd4d43370995e204a0`）的 `SleepAura`（PathID `1027297612833877500`）及其 `Aura`（`-5653823425127780868`）一致：被动 `mudrok_s_3[sheltering]` 带闭锁组合与晕眩／冻结／沉默反制；以独立强制行动限制和禁挡配合标准无敌、三项 Anti 实现，清除既有相应异常并拒绝再次施加。闭锁不卸载天赋护盾；无敌拒绝可受保护的伤害，因此不消耗护盾。光环的目标验证器 `-430259048260768260` 为敌方、地面加空中、DEFAULT，子效果离开范围或光环结束时撤销，移动速度按 Prefab `formulaItem=3` 最终乘算贡献（系数 0.4）。

- **S3 醒来。** `Awake`（PathID `-8463938475081667076`）绑定 `atk`、`def`、`base_attack_time` 直接乘算及 mode=1；`buff_template_data.mudrok_s_3` 的 ON_BUFF_START 先 SwitchMode，再 TriggerAbility(Stun)，ON_BUFF_FINISH 恢复默认 mode。`Stun`（`-2267729391941652996`）选择全量合格地面目标，使用原表13格 `x-1` 区域，以普通可抵抗晕眩独立施加，来源撤退不取消；闭锁解除后一次执行。采用独立强化普攻，攻防增益和攻击间隔变化只在后20秒有效。

- **S3 攻击选择与时序。** [S3 Mode Prefab 原件](../targeting-selector-followup-20261129/mudrock-character.json)的 `BlockedOrAdvancedSelector`（PathID `-5524318107746545488`）启用阻挡数限额、至少1个目标、`postFilter=0`。按[案例 33](../../cases/33-targeting-and-targetable-pipeline.md#5-排序限额与作用顺序)，先取合格实际阻挡对象，再于普攻范围按创建时间补足当前阻挡数限额；输出为近战物理普通伤害。Mode MeleeAttack（`1146739745186468016`）等待攻击动画事件、未设最长拉伸限制；[动作时间原件](../action-timing-20261014/records.json)的 `Skill_2_Attack` 原长34帧、释放17帧，authoredSpeed=1；由标准攻速时序模板采样。
