# 残党乐团圆号手与巫王乐团圆号手

[参数](../../../../packages/battle/src/content/enemies/act29side/remnant-hornist/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act29side/remnant-hornist/unit.ts)支持 `enemy_1373_ltnhor`、`enemy_1373_ltnhor_2`。卫戍协议 V3_1_1 非教学入口为 CRITIC 4、7，在[相同等级管乐家的随队表](../../../research/evidence/enemy-e4-b-20261211/tables.json#L6461)中列出。未见[乐曲切换环境](../../../research/evidence/enemy-e4-b-20261211/README.md#L13)，仅启用默认模式，不附加激昂变奏的法术攻击。

[普通射击](../../../research/evidence/enemy-e4-b-20261211/config.json#L32848)按仇恨从半径 1.5 格内的地空普通目标选一人，受阻时改用对阻挡者的射击。两项普攻各有 3 秒周期，均在释放时按[模板 1546](../../../research/evidence/enemy-e4-b-20261211/config.json#L37964)强制增加 1 点技力。[原表](../../../research/evidence/enemy-e4-b-20261211/tables.json#L4087)初始 0、上限 2、自然回复速度 0。

[双目标射击](../../../research/evidence/enemy-e4-b-20261211/config.json#L22410)在本轮结束且技力充足时优先发动。先锁阻挡者，再按范围仇恨去重补足两人。有一个目标就可支付 2 点技力，沉默时只能普攻。技能独立冷却为 0，不重置普攻周期，已支付的技力不会因中断返还。见[敌人技能契约](../../../research/cases/08-action-eligibility-and-interruption.md#L108)。

[各次射击](../../../../packages/battle/src/content/enemies/act29side/remnant-hornist/action.ts)均绑定客户端 26-11-27 的 Attack，原长 53 帧，第 20 帧发弹，速度与缩放上限均为 1。每目标一枚物理追踪弹，每秒 10 格，寿命 10 秒，按攻击力 100% 结算。同轮共用命中样本，技能自身不充能。[回归](../../../../packages/battle/test/content/enemies/act29side/remnant-hornist.test.js)
