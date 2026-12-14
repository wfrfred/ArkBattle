# 敌人接入

按完整 ID 查找已支持的[敌人配置](../../architecture/data.md#敌人静态资料)。同族变体放在同一目录，实际身份、能力组合与数值由所选配置决定。

| 家族 | 已支持的数据库 ID | 入口与候选来源 |
| --- | --- | --- |
| [猎狗、猎狗pro](hound.md) | `enemy_1000_gopro`、`enemy_1000_gopro_2` | 普通关卡、卫戍协议 m01 首次出兵 |
| [弩手](crossbowman.md) | `enemy_1003_ncbow` | 普通关卡出兵 |
| [源石虫](originium-slug.md) | `enemy_1007_slime` | 卫戍协议 01 首次出兵 |
| [妖怪、妖怪 MKII、威龙](yokai.md) | `enemy_1005_yokai`、`enemy_1005_yokai_2`、`enemy_1005_yokai_3` | 基础型波次及分支，后两型特殊敌及随队 |
| [法术大师 A1、A2](arts-master.md) | `enemy_1041_lazerd`、`enemy_1041_lazerd_2` | A1 逃离关波次，两型特殊敌，A2 悬赏 |
| [帝国炮火先兆者、帝国炮火中枢先兆者](imperial-artillery.md) | `enemy_1112_emppnt`、`enemy_1112_emppnt_2` | 基础型特殊敌候选，部分模式禁用。中枢型悬赏 |
| [“萨科塔之翼”](sankta-wing.md) | `enemy_10083_hlbird` | 特殊敌随队 |
| [节日气球](festival-balloon.md) | `enemy_10040_cnvbln` | 悬赏本体，未接入狂欢活动装置 |
| [高能源石虫](infused-originium-slug.md) | `enemy_1021_bslime` | 悬赏本体，死亡弹由本体发射 |
| [隐形术师](invisible-caster.md) | `enemy_1023_jmage` | 悬赏本体 |
| [幽灵组长](ghost-leader.md) | `enemy_1026_aghost` | 给定悬赏词条选出的 ID 后构造本体 |
| [Dor-β号复制体](dor-replica.md) | `enemy_1252_lysytb_2` | 特殊敌随队 |
| [Dor-1号失败品、Dor-α号失败品](dor-failure.md) | `enemy_1251_lysyta`、`enemy_1251_lysyta_2` | 特殊敌随队 |
| [军用猎狗、高级军用猎狗](military-hound.md) | `enemy_1325_cbgpro`、`enemy_1325_cbgpro_2` | 特殊敌候选及随队 |
| [联合政府军犬pro](coalition-hound.md) | `enemy_1401_pogpro_2` | 特殊敌随队 |
| [重装防御者、重装防御组长、重装五十夫长](heavy-defender.md) | `enemy_1006_shield`、`enemy_1006_shield_2`、`enemy_1006_shield_3` | 组长在 h07_01、h07_01_s 出兵，其余为悬赏或特殊敌候选 |
| [萨卡兹大剑手、萨卡兹大剑组长](sarkaz-greatswordsman.md) | `enemy_1010_demon`、`enemy_1010_demon_2` | 特殊敌候选及随队 |
| [步兵](infantry.md) | `enemy_1046_agent` | 特殊敌随队 |
| [访问团新兵、访问团老兵](delegation-soldier.md) | `enemy_1381_winman`、`enemy_1381_winman_2` | 特殊敌随队 |
| [宿主士兵](possessed-soldier.md) | `enemy_1043_zomsbr` | 特殊敌随队 |
| [宿主重装士兵](possessed-heavy-defender.md) | `enemy_1061_zomshd` | 特殊敌随队 |
| [测试用动力装甲](test-power-armor.md) | `enemy_1254_lypa_2` | 部分模式的特殊敌候选 |
| [泥岩巨像](mudrock-colossus.md) | `enemy_1092_mdgint` | 悬赏 |
| [单核掠食者、异光体掠食者](seaborn-predator.md) | `enemy_1433_dsbasi`、`enemy_1433_dsbasi_2` | 特殊敌随队 |
| [迷茫的修理小助手](repair-assistant.md) | `enemy_10073_mpcar` | 悬赏本体，终端派生待接 |

[关卡解析器](../../../src/content/level/enemy.ts)按实际 ID 选择对应家族的参数和 Unit 工厂。关卡出兵、其他玩法选择及技能派生分别负责本次出生的条件、路线和登记。卫戍协议在这里仅验证选中的出兵动作和单位行为，完整玩法与自动投放仍由外部提供。

卫戍协议的动态入口按 `activity_table.json` 中 `AUTOCHESS.act3autochess.V3_1_1` 的非教学配置核对。特殊敌权重及随队槽位查 `specialEnemyInfoDict`，禁用名单查 `modeDataDict`，悬赏查 `effectBuffInfoDataDict`。表中的候选、随队和悬赏只确认了配置来源及指定 ID 后的本体行为，实际抽选、投放和奖励结算尚未接入。

## 能力装配

- [资料分层](../../architecture/data.md#敌人静态资料)后，家族用 [readEnemyId 和 assertPrefab](../../../src/content/enemies/common/parameters.ts) 校验完整 ID 及预期 Prefab。表中各家族目前均要求同名 Prefab。关卡独立读取计数和出口扣血，直接构造敌人只需本体参数。
- [baseUnit](../../../src/content/enemies/common/unit.ts)装配基础属性、分类与受选等共同能力。各家族显式选择空地层、路线、空间存在、阻挡、行动与特性。攻击力属于 Offense，无攻击单位也能保留该属性，无需提供攻击间隔。

## 普通步行

- [步行运动和标准受力体](../../../src/content/enemies/common/movement.ts)各自独立。当前步行敌人采用[项目命中圆近似](../../architecture/semantics.md#已确认的项目政策)，半径 0.2。[入场 Hook](../../../src/content/enemies/common/hook.ts)分别登记行动停步与路线朝向。幽灵组长无需行动停步。
- [攻击阻挡者](../../../src/content/enemies/common/attack.ts)的近战行动只选择当前阻挡者，行动占用期间暂停行进，释放时复验目标能否受伤。各攻击声明自己的伤害类型、占用时长、释放偏移和缩放上限（`null` 表示无上限），按[攻击时序](../../research/cases/07-action-timing-and-animation.md)缩放。
- [接战与范围选敌](../../../src/content/enemies/common/targeting.ts)分别处理阻挡者直选、圆形范围内地面目标的仇恨排序。弩手和隐形术师受阻切换近战，Dor-β号复制体受阻仍使用原远程攻击。
- 各家族按合并后的免疫配置在入场时安装耐久的标准免疫。支持沉默和沉睡免疫，关卡可增减两项资格。其他开启的免疫配置在参数入口拒绝。

## 飞行与受选层

- 出兵动作按[路线](../../architecture/level.md)提供 FLY 运动模式。本体以 AIR 参与受选和阻挡，允许空中阻挡者接战，通常的地面阻挡者无法拦截。具备攻击的这批飞行敌人受阻时仍使用原攻击和冷却，改为直取阻挡者。
- [转向参数](../../../src/content/enemies/common/movement.ts)取自实际 MoveController。妖怪三型、法术大师两型、先兆者两型使用 20 和 100，萨科塔之翼与节日气球使用与普通步行相同的 8 和 10。转向参数不决定运动模式。
- 这九个 Prefab 均为运动学刚体。重量可查询并参与属性修正，受力限制阻止进入失衡。沿用项目二维命中圆近似，未模拟飞行高度。
- [MKII 验收](../../../test/content/enemies/yokai.test.js)区分远程单位身份和直接近战伤害途径。[先兆者验收](../../../test/content/enemies/imperial-artillery.test.js)覆盖定点延迟群伤，[萨科塔之翼验收](../../../test/content/enemies/sankta-wing.test.js)覆盖一次性半血自惧。

公共验收见[参数继承与覆盖](../../../test/content/enemies/parameters.test.js)、[行进与接战](../../../test/content/enemies.test.js)和[出兵编译](../../../test/content/level/route-schedule.test.js)。
