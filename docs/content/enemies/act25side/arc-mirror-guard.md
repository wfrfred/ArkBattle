# 弧光镜卫与弧光镜卫长

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act25side/arc-mirror-guard/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act25side/arc-mirror-guard/unit.ts)支持卫戍协议 V3_1_1 非教学配置的 `enemy_1329_cbshld` 和 `enemy_1329_cbshld_2`。两者对应[普通型](../../../research/evidence/enemy-e5-c-20261211/tables.json#L5327)和[卫长](../../../research/evidence/enemy-e5-c-20261211/tables.json#L5375)的后半程特殊敌人配置。卫长另受 [inactiveEnemyKey](../../../research/evidence/enemy-e5-c-20261211/tables.json#L5512) 限制。

## 关键机制与依据

[护甲损耗](../../../../packages/battle/src/content/enemies/act25side/arc-mirror-guard/talent.ts)对应 [Holder 1383](../../../research/evidence/enemy-e5-c-20261211/config.json#L23883) 的事件 10。每次收到未取消的伤害，先前计算的本笔伤害保持不变，后续计算使用减少后的双抗。生命流失不计数。每次防御 −50、法抗 −2，按加算项累计，实际属性仍受下限约束。被动不受沉默影响，停用撤销贡献并停止计数，恢复时按原计数重建。

[普通型](../../../research/evidence/enemy-e5-c-20261211/tables.json#L1659)在 80 次达到 −4000、−160，[卫长](../../../research/evidence/enemy-e5-c-20261211/tables.json#L1883)在 85 次达到 −4250、−170。客户端 `AttributeModifierWithCertainBuffCount.Execute`（方法 99652）在 `0x1810f3ae7` 读取黑板 `max_stack_cnt`，仅缺键时回退到[模板的 80](../../../research/evidence/enemy-e5-c-20261211/config.json#L23955)。`0x1810f3bed` 至 `0x1810f3c1f` 将层数除以上限，截到 0 至 1 后乘属性总量。[卫长回归](../../../../packages/battle/test/content/enemies/act25side/arc-mirror-guard.test.js)提高基础防御，使最后五层在下限以上可见。

[普通型](../../../research/evidence/enemy-e5-c-20261211/config.json#L5431)和[卫长](../../../research/evidence/enemy-e5-c-20261211/config.json#L3799)的 Default Combat 均按[普通步行近战](../README.md#普通步行)攻击阻挡者，造成单体物理伤害。客户端 26-11-27 的 Attack 动画原长 70 帧，第 27 帧触发 OnAttack，映射速度 1，缩放上限 1。

## 取舍与未核实项

只保存会改变双抗的有效计数。原生计数标记最多 100 层，外观切换阈值不改变战斗效果。未模拟外观、模式抽选或运行时热更新。
