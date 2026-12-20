# “喷射罐”、“喷爆罐”

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act30side/jet-canister/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act30side/jet-canister/unit.ts)支持卫戍协议 V3_1_1 非教学敌人 `enemy_1385_winbom`、`enemy_1385_winbom_2`，按等级 0 核验。分别为 CRITIC 的[投石机与榴弹炮](catapult.md)随队单位。这里只实现本体，未验证动态抽选与整关出生。

## 战斗行为

[普通攻击](../../../../packages/battle/src/content/enemies/act30side/jet-canister/action.ts)和接战同用 MultiMeleeAttack，阻挡时攻击阻挡者，自由时在半径 1 内选地空单体。Attack_Begin 为 18 帧，Attack_Loop 为 30 帧且首帧触发，Attack_End 为 8 帧，上下方向映射同长。按黑板固定占用 4 秒，单轮锁定同一人，第 18、48、78 帧分别结算 100% 攻击力的近战法伤。存活时施放结束或中断按 ON_CAST_END 自缴械 3 秒，攻速不改变这两个计时。

[死亡爆炸](../../../../packages/battle/src/content/enemies/act30side/jet-canister/explosion.ts)在非沉默死亡时生成独立弹体，1 秒后在原位半径 1.55 内重选地面目标，忽略迷彩，先给 10 秒可抵抗寒冷，再按死亡时攻击力造成 100% 法术溅射伤害。[对我方寒冷](../../../research/cases/112-enemy-pools-visibility-freeze-and-cardinal-rays.md)重复时可冻结，不附额外法抗下降。Holder 3427、3426 另查燃烧中的紧急供暖器，当前模式无对应装置与标记来源，未模拟熄火。

## 证据与验收

[图鉴、原表和活动关联](../../../research/evidence/enemy-e4-c-20261211/tables.json#L36) · [能力与弹道配置](../../../research/evidence/enemy-e4-c-20261211/config.json#L3396) · [调查记录](../../../research/evidence/enemy-e4-c-20261211/README.md) · [PRTS · “喷射罐”](https://prts.wiki/w/“喷射罐”) · [真实 ID 回归](../../../../packages/battle/test/content/enemies/act30side/jet-canister.test.js)

动作按客户端 26-11-27 实际模式绑定的 Spine 动画折算，每秒 30 Tick。文中帧数从起手计，缩放前取整。
