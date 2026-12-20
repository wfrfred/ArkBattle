# 访问团强攻冠军

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act30side/delegation-champion/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act30side/delegation-champion/unit.ts)只支持 `enemy_1389_winbab_2`。[等级 0](../../../research/evidence/enemy-e4-c-20261211/tables.json#L1403) 步行，基础攻击周期 90 Tick，射程 3.5 格。

## 关键机制与依据

[隐匿开关](../../../research/evidence/enemy-e4-c-20261211/config.json#L2067)在入场时开启，受阻立即撤销，[解阻时立即恢复](../../../../packages/battle/src/content/enemies/mechanics/invisibility.ts)。攻击、受伤和沉默均不影响开关，反隐仍可抑制恢复后的受选限制。

按[模式绑定](../../../research/evidence/enemy-e4-c-20261211/config.json#L1050)，受阻和未受阻共用[远程普攻](../../../../packages/battle/src/content/enemies/act30side/delegation-champion/action.ts)及冷却。受阻时直取阻挡者，否则按仇恨选一个普通地面或空中目标。客户端 26-11-27 的 Attack 原长 35 帧，缩放上限 1，第 11 帧发射[追踪弹](../../../research/evidence/enemy-e4-c-20261211/config.json#L19790)。弹速每秒 10 格，寿命 10 秒，单次物伤为攻击力的 100%。

## 卫戍协议入口

V3_1_1 非教学[隐匿池后半特殊敌](../../../research/evidence/enemy-e4-c-20261211/tables.json#L4464)可带访问团新兵和隐形弩手组长，实际抽选及随队投放由模式层决定。[二次筛选](../../../research/evidence/enemy-e4-c-20261211/config.json#L2196)依赖 `trap_winfire_fire_protection`，[本模式未见供暖器来源](../../../research/evidence/enemy-e4-c-20261211/README.md#L5)，未启用该优先条件。
