# 水遁忍者

[参数](../../../../packages/battle/src/content/enemies/act44side/water-ninja/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act44side/water-ninja/unit.ts)支持 [`enemy_10116_ymgtop`](../../../research/evidence/enemy-e6-b-20261211/tables.json#L3) 等级 0。卫戍协议 V3_1_1 非教学入口为悬赏 `enemyeffect_17_5`，第 2 轮。

Default 的 Combat 近战物理攻击阻挡者，空闲攻击接 NeverTrigger。[旋转](../../../../packages/battle/src/content/enemies/act44side/water-ninja/rotation.ts)由 SwitchModeTrigger 启动，沉默限制起手，初始 10 秒。按[模式冷却](../../../research/cases/08-action-eligibility-and-interruption.md)在返回 Default 后计后续 60 秒，该技能启用检查包含父模式，[离开 Default 时暂停](../../../research/evidence/enemy-skill-semantics-20261110/native/facts.md#L44)。技能不消耗共享技力。

M1 的 Combat 为空，移动中也可旋转。每 1 秒按攻击资格检查，在半径 1 内对所有符合条件的敌对普通地面目标分别造成攻击力 1.2 倍的物理近战伤害，忽略迷彩。禁止攻击时跳过当次。旋转最多 60 秒，仅旋转生效期间监听 `unbalance.ended`。切入后首秒内结束的失衡直接忽略，保护期后在场时一旦失衡结束就立即退出旋转，包括浮空强制结束。Skill_Begin 和 Skill_End 过渡分别占 14 和 15 Tick，仅过渡期间停步并施加缴械与强制缴械。按 [Case 114](../../../research/cases/114-enemy-devour-counted-damage-and-transfer.md) 区分控制时段和持续攻击。

[客户端 26-11-27 的能力绑定](../../../research/evidence/enemy-e6-b-20261211/config.json#L454)与 Spine 时间按每秒 30 Tick 折算，普攻动画长 45 Tick，第 16 Tick 释放，缩放上限 1。 [关键回归](../../../../packages/battle/test/content/enemies/act44side/water-ninja.test.js)
