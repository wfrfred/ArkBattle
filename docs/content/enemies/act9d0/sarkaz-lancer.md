# 萨卡兹穿刺手

[参数](../../../../packages/battle/src/content/enemies/act9d0/sarkaz-lancer/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act9d0/sarkaz-lancer/unit.ts)支持 [`enemy_1072_dlancer`](../../../research/evidence/enemy-e5-a-20261211/tables.json#L320) 等级 0。卫戍协议 V3_1_1 非教学特殊敌队长槽可带 1071 和 1010_2。非教学的 11 个模式均以 `inactiveEnemyKey` 禁用该队长，未发现静态出兵，仅支持本体构造。

Default 的物理近战只打阻挡者。[冲锋](../../../../packages/battle/src/content/enemies/mechanics/charge.ts)从首次检查起每 0.1 秒监听，未受阻且无眩晕、束缚时允许启动。按黑板每 0.5 秒向移速乘区加 0.5，眩晕或束缚清除。被阻挡后保留已经启动的冲锋，首击另按结算时每秒移速 ×600 造成物理近战伤害，追加段不供受击回技力，随后清除冲锋。追加段沿用本次攻击的[命中快照](../../../architecture/resource.md)，失手时仍消耗冲锋。

Holder 133–137 给出条件和派生层。[周期规则](../../../research/cases/01-buff-installation-and-parent-scope.md)下将 `trig_cnt=25` 作为周期触发预算，耗尽后停止加层。未发现非零前置时长。本模式没有可用入口，层数上限与首等只按配置解释。

[客户端 26-11-27 的能力绑定](../../../research/evidence/enemy-e5-a-20261211/config.json#L3128)与 Spine 时间按每秒 30 Tick 折算，普攻动画长 36 Tick，第 4 Tick 释放，缩放上限 1。
