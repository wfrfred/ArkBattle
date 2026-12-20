# 萨卡兹骸骨卫士长

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/main-13/sarkaz-bone-guard-leader/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-13/sarkaz-bone-guard-leader/unit.ts)支持卫戍协议 `V3_1_1` 非教学模式的 [`enemy_1363_spnshd_2`](../../../research/evidence/enemy-e5-c-20261211/tables.json#L488)，等级 0，步行。随寄生者入场，候选抽选与投放归模式层。

## 战斗行为

[物理近战](../../../research/evidence/enemy-e5-c-20261211/config.json#L7467)只攻击阻挡者，Attack 原长 37 帧，第 19 帧出手，缩放上限 1。嘲讽等级 2。

[Holder 2973](../../../research/evidence/enemy-e5-c-20261211/config.json#L24545) 在承受伤害时校验实际伤害来源。合格的敌对地空单位攻击速度降低 40，持续 5 秒。使用同一个 UNIQUE 组，重复命中不叠加、不刷新。卫士长倒下后已经施加的减速继续计时。

[非坠落死亡](../../../research/evidence/enemy-e5-c-20261211/config.json#L24773)时立即沿原路线派生两只[血珀](newborn-bloodline.md#血珀)。另有半径 1 的巫术炸弹限制移动光环，本模式未见真实炸弹标记来源，不限制普通单位。

[玩法回归](../../../../packages/battle/test/content/enemies/main-13/sarkaz-bone-guard-leader.test.js)
