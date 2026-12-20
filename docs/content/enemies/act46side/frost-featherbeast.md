# 拥霜羽兽

[参数](../../../../packages/battle/src/content/enemies/act46side/frost-featherbeast/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act46side/frost-featherbeast/unit.ts)支持 [`enemy_10141_xdpeng_2`](../../../research/evidence/enemy-e6-b-20261211/tables.json#L8) 等级 0。卫戍协议 V3_1_1 非教学入口为悬赏 `enemyeffect_16_9`，第 1 轮，限 `_2`。

Default 的 [Attack 与 Combat](../../../../packages/battle/src/content/enemies/act46side/frost-featherbeast/action.ts)均发射物理追踪弹。空闲选择 1.5 格内普通地面目标，受阻时选阻挡者。客户端 `projectile_enemy_xdpeng` 的 AdvancedMovement 速度为每秒 10 格，SimpleProjectile 寿命 10 秒。

[切换](../../../../packages/battle/src/content/enemies/act46side/frost-featherbeast/speed.ts)只响应在场时首次 `unbalance.ended`，先撤销监听再尝试 switch。若浮空等限制阻止起手，每 0.1 秒重试，后续失衡结束不另开重试。施法开始时中断当前攻击，结束后最终移速 ×2 并通过标准 BLOCK_FREE 解开阻挡。Speed 的 Combat 为空，无后续普攻或重复加速。switch 的 Skill 键实际映射到 Die_3，速度 1，持续 50 Tick，无攻击事件。BuffToOwner 在[施法结束事件 3](../../../research/evidence/ammo-cancellation-20261105/README.md#L33)安装 Holder 2211，包括在场中断。沉默限制起手。[失衡结束与状态身份](../../../research/cases/114-enemy-devour-counted-damage-and-transfer.md)

[客户端 26-11-27 的能力绑定](../../../research/evidence/enemy-e6-b-20261211/config.json#L7346)与 Spine 时间按每秒 30 Tick 折算，普攻动画长 50 Tick，第 25 Tick 释放，缩放上限 1。 [关键回归](../../../../packages/battle/test/content/enemies/act46side/frost-featherbeast.test.js)
