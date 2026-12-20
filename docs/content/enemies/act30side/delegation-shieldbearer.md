# 访问团持盾者

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act30side/delegation-shieldbearer/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act30side/delegation-shieldbearer/unit.ts)支持卫戍协议 V3_1_1 非教学配置的 `enemy_1387_winshd`。见[后半程特殊敌人配置](../../../research/evidence/enemy-e5-c-20261211/tables.json#L5339)，未验证动态投放。

## 关键机制与依据

[冷盾](../../../../packages/battle/src/content/enemies/act30side/delegation-shieldbearer/talent.ts)按 [Default 的 ColdShield](../../../research/evidence/enemy-e5-c-20261211/config.json#L13394) 等待首个完整周期。[黑板](../../../research/evidence/enemy-e5-c-20261211/tables.json#L3451)给出间隔 3 秒，入场无层数，每 90 个生效 Tick 加一层，最多 10 层。[Holder 3421](../../../research/evidence/enemy-e5-c-20261211/config.json#L25256) 每层增加 10% 防御和 5 法抗。等级 0 从 1200 防御、20 法抗升至 2400 防御、70 法抗。见[首层与封顶回归](../../../../packages/battle/test/content/enemies/act30side/delegation-shieldbearer.test.js)。

周期被动和已叠护盾分别存续，均不响应沉默。停用周期被动暂停计时，已有层数保留。护盾停用时撤销双抗，恢复时按现有层数重新计算。

[Default 的 Combat](../../../research/evidence/enemy-e5-c-20261211/config.json#L12932) 按[普通步行近战](../README.md#普通步行)攻击阻挡者，造成单体物理伤害。客户端 26-11-27 的 Attack 动画原长 41 帧，第 17 帧触发 OnAttack，映射速度 1，缩放上限 1。

## 取舍与未核实项

[供暖器联动](../../../research/evidence/enemy-e5-c-20261211/config.json#L24916)可切入 Burn 模式并周期减层。本模式未见对应装置实例，按默认模式装配。外观阈值不限制实际层数。
