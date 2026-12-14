# 敌人接入

按完整 ID 查找已支持的[敌人配置](../../architecture/data.md#敌人静态资料)。同族变体放在同一目录，实际身份、能力组合与数值由所选配置决定。

| 家族 | 已支持的数据库 ID | 已验证的入口 |
| --- | --- | --- |
| [猎狗、猎狗pro](hound.md) | `enemy_1000_gopro`、`enemy_1000_gopro_2` | 普通关卡、卫戍协议 m01 首次出兵 |
| [弩手](crossbowman.md) | `enemy_1003_ncbow` | 普通关卡出兵 |
| [源石虫](originium-slug.md) | `enemy_1007_slime` | 卫戍协议 01 首次出兵 |
| [幽灵组长](ghost-leader.md) | `enemy_1026_aghost` | 给定悬赏词条选出的 ID 后构造本体 |

[关卡解析器](../../../src/content/level/enemy.ts)按实际 ID 选择对应家族的参数和 Unit 工厂。关卡出兵、其他玩法选择及技能派生分别负责本次出生的条件、路线和登记。卫戍协议在这里仅验证选中的出兵动作和单位行为，完整玩法与自动投放仍由外部提供。

## 普通步行

- [资料分层](../../architecture/data.md#敌人静态资料)后，家族用 [readEnemyId 和 assertPrefab](../../../src/content/enemies/common/parameters.ts) 校验完整 ID 及预期 Prefab。猎狗两种变体、源石虫、弩手和幽灵组长均要求各自的同名 Prefab。关卡独立读取计数和出口扣血，直接构造敌人只需本体参数。
- [baseUnit](../../../src/content/enemies/common/unit.ts)装配基础属性、分类与受选等共同能力。各家族显式选择空地层、路线、空间存在、阻挡、行动与特性。攻击力属于 Offense，无攻击单位也能保留该属性，无需提供攻击间隔。
- [步行运动和标准受力体](../../../src/content/enemies/common/movement.ts)各自独立。当前步行敌人采用[项目命中圆近似](../../architecture/semantics.md#已确认的项目政策)，半径 0.2。[入场 Hook](../../../src/content/enemies/common/hook.ts)分别登记行动停步与路线朝向。幽灵组长只选用路线朝向。
- 普通近战步行敌人在接战时攻击阻挡者，行动占用期间暂停行进。[物理近战](../../../src/content/enemies/common/attack.ts)只选择当前阻挡者，释放时复验目标能否受伤。各攻击声明自己的占用时长和释放偏移，按[攻击时序](../../research/cases/07-action-timing-and-animation.md)缩放。

公共验收见[参数继承与覆盖](../../../test/content/enemies/parameters.test.js)、[行进与接战](../../../test/content/enemies.test.js)和[出兵编译](../../../test/content/level/route-schedule.test.js)。
