# 莱塔尼亚盟约召唤物

## 构造与出生

[参数](../../../../packages/battle/src/content/enemies/act3autochess/leithanien-summons/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act3autochess/leithanien-summons/unit.ts)覆盖卫戍协议两种等级 0、[无覆写](../../../research/evidence/enemy-e1-b-20261211/tables.json#L4552)的配置。两者都是 ALLY 阵营的 Enemy，具备步行路线和主动阻挡能力，不作被阻挡者。

| 原表 | 生命 / 攻击 | 移速 / 阻挡数 | 单体法术普攻 | Attack 总帧 / 释放帧 |
| --- | --- | --- | --- | --- |
| [“一个小节” enemy_9025_aclts](../../../research/evidence/enemy-e1-b-20261211/tables.json#L3613) | 2350 / 450 | 0.7 / 1 | 近战 0.5 | 30 / 17 |
| [“一个乐部” enemy_9026_acltm](../../../research/evidence/enemy-e1-b-20261211/tables.json#L3824) | 8500 / 950 | 0.5 / 2 | 远程 2.4 | 35 / 19 |

按[召唤模板](../../../research/evidence/leithanien-summons-20261109/content/templates.json#L732)，模式负责触发、升级抽选、玩家计数及上限、选最近可通行格和统计。外部用目录返回的 Definition 经 `unit.initialize` 和 `unit.add` 入场，传 WALK、零偏移、等待 999 秒且无出口的主路线。测试覆盖这一手工入口，未接整局盟约的出兵流程。

## 追逐与交战

按 [Case 32](../../../research/cases/32-leithanien-summons-blocking-and-movement.md) 和[小节](../../../research/evidence/enemy-e1-b-20261211/config.json#L38034)、[乐部](../../../research/evidence/enemy-e1-b-20261211/config.json#L37312)的追踪配置，入场安装耐久的[追逐效果](../../../../packages/battle/src/content/enemies/mechanics/pursuit.ts)。每秒按全场地面敌人仇恨重选，追目标所在格，偏移为零。搜空保留有效目标，到达清单位、留格，无目标时按独立的 5 秒默认搜索间隔选自身格，间隔内目标离场保留先前追踪格。进入射程不标记到达。

[小节](../../../research/evidence/enemy-e1-b-20261211/config.json#L36513)与[乐部](../../../research/evidence/enemy-e1-b-20261211/config.json#L31790)各自的 Attack 和 Combat 共用 `normal-attack`，基础周期 90 Tick。[行动](../../../../packages/battle/src/content/enemies/act3autochess/leithanien-summons/action.ts)先取合格被挡者，再按射程内地面敌人仇恨补足一个目标，与追逐选择独立。存在存活且非无敌的被挡者、有可攻击目标或正在执行行动时停止自主移动，冷却期间仍可停走。仅剩无敌关系时可继续追逐。

## 流失与乐部双击

两者的 [heal_free](../../../research/evidence/enemy-e1-b-20261211/config.json#L33255) 限制普通治疗选取。[流失](../../../research/evidence/enemy-e1-b-20261211/config.json#L44092)按[首跳配置](../../../research/evidence/enemy-e1-b-20261211/config.json#L28713)等 1 秒，之后每秒无来源直接结算当前生命上限 15% 的 LOSS。满血无干预第七跳死亡。

[乐部 Sk1](../../../research/evidence/enemy-e1-b-20261211/config.json#L39474) 攻回 0/3，每次普攻释放回复 1，充足且空闲有目标时支付 3，忽略沉默。按[双发配置](../../../research/evidence/enemy-e1-b-20261211/config.json#L35382)和本批 `enm_art_30.8258a0.ab` 的 `enemy_9026_acltm.skel`，Skill 取固定 35 帧，第 16、23 帧各发一颗完整法伤弹，技能不自回技力。普攻弹 `projectile_enemy_acltm`、技能弹 `projectile_enemy_acltm_sk` 均为速度 10、寿命 5 秒的追踪弹。行动不等落弹，按 [Case 08 §8](../../../research/cases/08-action-eligibility-and-interruption.md) 在技能结束时重置普攻周期。

[图鉴](../../../research/evidence/enemy-e1-b-20261211/tables.json#L536)写第三次攻击后下次二连。项目按零独立冷却调度，未保证默认攻速下能赶在第七跳前施放。双发沿用同一次锁定，首个目标提前死亡时不改选。原生抢先施放和二次改选均未实测。

## 盟约输入与回归

裸工厂不附带盟约收益。把 [`leithanienBond({ stacks, isBeneficiary })`](../../../../packages/battle/src/content/enemies/act3autochess/leithanien-summons/bond.ts) 返回的 Hooks 传给初始化输入。两项回调均接收当前战斗状态和单位引用。

- `stacks(battle, source)` 由模式按玩家和区域返回有效层数。[召唤加成](../../../research/evidence/leithanien-summons-20261109/content/templates.json#L433)立即并每 0.3 秒采样，攻击力倍率加成 30% + 每层 1%。
- `isBeneficiary(battle, source, target)` 由模式判断盟约与联防归属。仅乐部启动时对当时在场的我方干员筛选一次。[光环](../../../research/evidence/enemy-e1-b-20261211/config.json#L43921)无半径，按[黑板](../../../research/evidence/enemy-e1-b-20261211/tables.json#L4013)每十层额外攻速为零，直接给固定攻速 +20。按独立派生处理不同来源叠加，父项结束仅撤销自身贡献。跨来源叠加及后来入场是否补挂未实测，当前不补挂。

[定向测试](../../../../packages/battle/test/content/enemies/act3autochess/leithanien-summons.test.js)覆盖真实目录构造、流失与禁疗、追地挡一及无敌后续走、远攻停步与挡二打单、加速沉默下的双弹与周期、盟约层数刷新、光环筛选与逐源清理、普通清洗后保留追逐。
