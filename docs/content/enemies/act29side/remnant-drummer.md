# 残党乐团鼓手与巫王乐团鼓手

[参数](../../../../packages/battle/src/content/enemies/act29side/remnant-drummer/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act29side/remnant-drummer/unit.ts)支持 `enemy_1376_ltndru`、`enemy_1376_ltndru_2`。卫戍协议 V3_1_1 非教学入口为 CRITIC 5、8，在[相同等级管乐家的随队表](../../../research/evidence/enemy-e4-b-20261211/tables.json#L6461)中列出。未见[乐曲切换环境](../../../research/evidence/enemy-e4-b-20261211/README.md#L13)，不启用激昂变奏的扩大范围。

[默认模式](../../../research/evidence/enemy-e4-b-20261211/config.json#L32642)按仇恨从 1.5 格内选一名普通地空目标，受阻时改为射击阻挡者。两项普攻各有 1.8 秒周期，发射每秒 10 格、寿命 10 秒的法术追踪弹，造成攻击力 100% 的伤害。[共享技力](../../../research/evidence/enemy-e4-b-20261211/tables.json#L5117)从 0 开始，每次普攻释放回复 1 点，上限 2。

[范围技能](../../../research/evidence/enemy-e4-b-20261211/config.json#L27485)在动作空闲时优先消耗 2 点技力，无目标也会发动。沉默禁止启动，已支付的技力不因中断返还。独立冷却为 0，不重置普攻周期。[模板 1538](../../../research/evidence/enemy-e4-b-20261211/config.json#L37469)在出手时按当前位置重查 2 格内所有可选普通地空目标，直接造成攻击力 100% 的远程法术伤害，不为自身回技力。

[三项动作](../../../../packages/battle/src/content/enemies/act29side/remnant-drummer/action.ts)均绑定客户端 26-11-27 的 Attack，原长 45 帧，第 20 帧触发，映射速度和缩放上限均为 1。[回归](../../../../packages/battle/test/content/enemies/act29side/remnant-drummer.test.js)覆盖空放起手与后进范围的空中单位。
