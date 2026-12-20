# 掠海漂移体

[参数](../../../../packages/battle/src/content/enemies/rogue-2/sea-skimmer/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/rogue-2/sea-skimmer/unit.ts)支持卫戍协议 V3_1_1 非教学 ELEMENT 候选 [`enemy_2025_syufo`](../../../research/evidence/enemy-e3-c-20261211/tables.json#L4063) 的等级 0 步行配置。骨海漂流体由模式层随组投放。

- [飞行](../../../../packages/battle/src/content/enemies/rogue-2/sea-skimmer/flight.ts)沿 WALK 路线前进，进入时取得空中层与失衡免疫。沿用 [Case 111](../../../research/cases/111-enemy-pools-ammo-rebirth-and-periodic-damage.md) 的分层判断，不另加浮空或禁挡。沉默不影响飞行。
- [Fly 被动](../../../research/evidence/enemy-e3-c-20261211/config.json#L19746)受眩晕、冻结或强制落地压制时，[Holder 8103](../../../research/evidence/enemy-e3-c-20261211/config.json#L22937) 切入 Normal 并施加 0.5 秒眩晕。移除飞行贡献，控制结束后仍可受阻挡与位移。Normal 的 RecoverAnim 只允许一次，按 Change 动画占用 20 帧，无攻击事件。
- [空中攻击](../../../research/evidence/enemy-e3-c-20261211/config.json#L19648)在 2.6 范围选地面目标，追踪弹 `projectile_enemy_syufo` 速度 10，寿命 5 秒。落地后[近战](../../../research/evidence/enemy-e3-c-20261211/config.json#L19491)只打阻挡者。两者均结算物理伤害，再按攻击力的 50% 施加侵蚀损伤。客户端 26-11-27 的 Attack_01、Attack_02 均为 40 帧，第 20 帧释放，速度和缩放上限为 1。

[验收](../../../../packages/battle/test/content/enemies/rogue-2/sea-skimmer.test.js)区分空地选敌、强制落地后永久失去远攻、短眩晕结束后可受阻并近战。
