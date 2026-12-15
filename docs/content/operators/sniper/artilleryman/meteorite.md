# 陨星

## 支持范围

- 两个常规技能、精英天赋及 ART-Y（`uniequip_002_meteo`）全阶段；普通高台部署、返费。
- ART-Y 的 `def_penetrate_fixed` 是固定穿防，不改目标 DEF；普通弹道来源注销后使用缓存攻击力，不再携带来源穿防，依据 [Case 18](../../../../research/cases/18-projectile-source-and-target-lifecycles.md)。分支验收：[炮手测试](../../../../../packages/battle/test/content/operators/sniper/artilleryman/artilleryman.test.js)。
- 验收：[陨星测试](../../../../../packages/battle/test/content/operators/sniper/artilleryman/meteorite.test.js)。

## 关键机制与依据

- **天赋与 S1**：每次攻击或施法抽样一次，成功则整枚炮弹共享当次攻击直接乘算增益。普通炮弹半径1、S1 半径2；S1 仅在下一次实际攻击机会启动，激活后锁定目标，结束或中断结束该激活，不独立于普通攻击槽和冷却。依据 [PRTS](https://prts.wiki/w/陨星) 与原表。
- **S2·高爆弹头**：有目标才可发动，空中优先（普通及 S1 无此排序）；到达时按半径 1 确定名单，主目标在前，逐个复查 HP 接收资格、减防并结算伤害，减防同名 DEFAULT 覆盖、10秒，不随施法者退场撤销。正常结束须同时满足施法动作预算及本轮炮弹失效，持续占位且阻回 SP，结束后恢复普攻。依据 [玩家机制测试](https://www.reddit.com/r/arknights/comments/ritmx0/) 与 [S2 施法与清弹补核](../../../../research/evidence/meteorite-s2-lifecycle-20261208/README.md)。
- **S2·清弹**：取消只清本轮实际炮弹，不清此前普通炮弹；普通停止或超时只尝试对存活主目标减防及保底伤害，不产生到达溅射；消除不触发保底。普通与 S1 主目标死亡仍溅射，S2 则无输出。依据 [Case 17](../../../../research/cases/17-projectile-stop-and-termination.md) 及上述技能证据。

## 取舍与未核实项

- 维持二维命中圆和 30Hz，普通、S1、S2 逻辑弹道均速度8、无抵达延迟；普通/S1 不依赖施法寿命。动画及 DEFAULT 绑定见[资源绑定摘录](../../../../research/evidence/operator-memo-bindings-20261208/meteorite.md)。
- 普通弹道注销规则取公共契约，尚未单独核实陨星专属 Prefab；主目标死亡溅射及 S2 清弹/到达的具体差异不推广到其他群攻技能。
