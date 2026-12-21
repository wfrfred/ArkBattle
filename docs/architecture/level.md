# 关卡装配

Level 是 Content 的关卡转换层。[Data](data.md) 负责通用原始资料的读取和换算，Level 将本次选择的资料转换为实际所需的地图、预置与调度输入，Core 创建并推进战斗。阵容和玩法选择由战斗包的调用方负责，卫戍协议的回合规则归[玩法包](../../packages/stronghold/README.md)。

## 独立转换入口

关卡转换按用途组织，不为原生关卡配置另建完整中间模型。以下入口直接消费原始资料并产出实际所需的 Core 输入：

| 文件 | 入口及职责 |
| --- | --- |
| [map.ts](../../packages/battle/src/content/level/map.ts) | `parseBattlefieldMap(raw, options)` 装配地图；options 明确传入沼泽、深水参数（无控制器时为 null）及原始地块 Prefab 提取结果（无条目时为空数组），仅解释命中地图地块身份的 Prefab，同一身份匹配首条资料；未命中条目不解析，每次装配按地块身份惰性缓存解析结果（含未命中）。调用者可用 consumeTileBlackboard 处理额外黑板字段；`parseSiteCondition(value, name)` 将无特殊条件的 0 转为 null，将已支持的单一高级部署条件掩码转为 SiteCondition，拒绝未知或多重条件；未接入的图层、地图标签及尚未确认消费语义的地图／地块 effects 暂明确拒绝。 |
| [route.ts](../../packages/battle/src/content/level/route.ts) | `parseRouteDefinition(raw, destinationType = "EXIT")` 解析独立的运动方式和 Route Plan；可明确选择 MOVE，无固定终点保留 null。 |
| [schedule.ts](../../packages/battle/src/content/level/schedule.ts) | `compileSpawnSchedule(level, selection, resolveEnemy, rngState, resolveRoute?, resolveActivation?)` 按实际选中的主线 Action 和 Branch 名称编译，返回 schedule、rngState、omittedActions 和 inactiveBranches；敌人及路线由调用者的 resolver 决定，默认路线 resolver 使用 EXIT。 |
| [predefined.ts](../../packages/battle/src/content/level/predefined.ts) | `parsePredefined(instance, tables)` 只解释调用者已选择的预置，按固定角色身份派发装置或地形控制器，返回 UNIT 的 InitialUnit 或 MIRE／DEEPSEA 的 InitialEffect 与地形参数。 |
| [create.ts](../../packages/battle/src/content/level/create.ts) | `createLevel(level, sources, configuration)` 组合上述入口，提供普通关卡的完整 Battle.Input。自带出兵规则的玩法可直接调用 `createField(level, sources)` 取得调度和随机种子以外的关卡输入。 |

`createLevel` 只装配关卡自身的输入，不接收或解析编队。`FieldSources` 包含预置所需的角色与技能原表（`Pick<Tables, "characters" | "skills">`）和原始 tileDeploymentPrefabs。`Sources` 另需传入同步的 `resolveEnemy: EnemyResolver`。关卡只引用[敌人解析器](../../packages/battle/src/content/enemies/resolver.ts)的类型，导入关卡装配入口不会加载敌人家族。`Configuration` 包含 schedule（Action 的 waveIndex／fragmentIndex／actionIndex 与 Branch 名称）和 rngState。它选择非隐藏预置，编译选中出怪，并提供部署资源、生命值和推击倍率（原始 options.moveMultiplier 映射至 pushMultiplier，普通移动倍率固定为 1）。返回的完整 Battle.Input 包含编译消耗随机数后的 rngState；initialCards 当前为空，将来可包含受支持的关卡自带卡牌。

地图含 `tile_duel_grassland` 或 `tile_speedup` 时，关卡分别安装隐匿模块或优化模块的全场控制器。`tile_yinyang_road` 和 `tile_yinyang_wall` 共用晦明控制器，`tile_yinyang_switch` 单独安装切换控制器。`tile_wooden_wall` 只提供地形身份，巨蕈由预置装置提供。优化模块逐格读取 `attack_speed` 和 `move_speed`。受益资格与离格行为见[地形契约](terrain.md#content-行为)。

## 出兵随机组与 Pack

编译显式选择的主线动作与指定 Branch 的完整 Phase，支持 SPAWN 和 ACTIVATE_PREDEFINED。按原数组中非空 `randomSpawnGroupKey` 首次出现的顺序建组，每组按候选的 `weight` 抽一次。无组动作即使带权重也不消耗随机数。`randomSpawnGroupPackKey` 标识关联动作，允许成员分散在候选前后。组名与 Pack 名各自独立，缺失、null 和空串均按无键处理。

| 范围 | 抽取时点 | Pack 的处理 |
| --- | --- | --- |
| 主线单个 Fragment | 编译时 | 删除每组落选动作及与其同 Pack 的所有动作，包括其他组的中奖动作。无组动作默认保留，命中被删 Pack 时一并删除。 |
| 单次 Branch Phase | 每次触发时 | 保留无组且无 Pack 的固定动作、中奖动作及同 Pack 的全部成员。只有 Pack 的动作随该 Pack 生效。 |

主线先筛选，再解析敌人和路线并展开 `count`。未显式选择的动作只记入 `omittedActions`，不会触发关联删除。要复现整组结果，选择时须纳入全部关联动作。Branch 将每个候选及关联成员编译为一个 `WeightedEntries` 选项，整组抽取后依[同刻顺序](schedule.md#调度时间)与其他条目合并。一个 Pack 若含多个不同组的候选，独立抽取可能导致同一成员重复出生，当前 Branch 编译明确拒绝此组合。

隐藏组、非 ALWAYS 策略以及混入 EMPTY 等其他动作的完整抽取仍需具体玩法处理。原生路径和适用范围见[案例 30](../research/cases/30-scheduler-action-data-fields.md#pack-与交错随机组的实际范围)。

## 隐藏预置激活

[`createActivationResolver(level, tables)`](../../packages/battle/src/content/level/activation.ts) 将选中的 `ACTIVATE_PREDEFINED` 解析为 [Operation](schedule.md#静态计划)。`createLevel` 已装配该解析器。独立调用 `compileSpawnSchedule` 时，只有选中激活动作才需要传入它。激活与出兵共用计时、同刻顺序和抽取规则，装置不参加出怪统计、波次等待和漏怪扣血。

动作的 `key` 匹配隐藏 `tokenInsts` 的别名，无别名时用 `inst.characterKey`。当前只支持占据 OCCUPANT 的预置 Unit。每次执行都按原位置创建新实例。同一别名再次激活时，先按 SCRIPT 移除旧实例，再尝试入场。格子已有其他单位占用时跳过本次激活。参见[昆图斯](../content/enemies/act18d3/quintus.md)及[子代](../content/devices/tentacle.md)。

[关卡打包](../../packages/battle/src/build/level.ts)早于分支选择，保留隐藏装置引用的角色和所选技能资料。未选择的装置不在开场登记，也不执行能力解析。预置卡牌仍不在此入口范围内。

## 标准组合与外部调用

标准组合支持[已接入敌人](../content/enemies/README.md)与阻隔工事、射击台、巨蕈、沼泽和深水控制器的开场预置。选中但尚未接入的身份由解析入口拒绝。其他玩法可以复用敌人解析器编译指定动作，或独立提供 resolver 与预置输入。单项出兵可用时，整关仍需满足地图、预置和模式规则的校验。

调用者可从[敌人构造目录](../../packages/battle/src/content/enemies/catalog.ts)取得完整的同步解析器，传给关卡装配入口。

```ts
import { createEnemyResolver } from "arkbattle/content/enemies/catalog.js";
import { createLevel } from "arkbattle/content/level/create.js";

const resolveEnemy = createEnemyResolver(enemyDatabase);
const input = createLevel(level, { tables, tileDeploymentPrefabs, resolveEnemy }, configuration);
```

按需加载时，调用者先准备所需的家族工厂和数据库记录，再用 [createSpawnResolver(database, factory)](../../packages/battle/src/content/enemies/resolver.ts) 构造同一签名的解析器。两种入口共享[资料分层与派生查询规则](data.md#敌人静态资料)。关卡根据出兵动作的 ID 从 `enemyDbRefs` 取得等级和覆写，再用解析器返回的 Unit Definition、计数与出口扣血参数编译出兵动作。

关卡与编队是平级输入来源。调用者独立构造编队，将其 Card、开场 Effect 和需要预布置的 Unit 与关卡对应数组按本次规则的顺序合并，再调用 Battle.initialize；保留关卡编译后的 RNG 状态。普通关卡沿用编队效果、预置控制器、地形效果的安装顺序，其他玩法可明确选择自己的顺序。手牌、预置 Unit 与开场无宿主 Effect 按[异构输入的类型配对](api-conventions.md#统一-typed-ref-与类型恢复)汇入 Battle.Input；开场 Unit 不携带统计或扣血字段。调用者可用[干员构造目录](../../packages/battle/src/content/operators/catalog.ts)按 ID 构造编队成员。Level 不引用该目录，阵容选择和玩法存档归调用者。

未选中的隐藏预置、出怪及未使用地块 Prefab 不解释。未选择的 optionalRunes／hardPredefines 和纯展示资料同样不进入标准组合。非空的当前 runes、globalBuffs、预置卡牌、地块定位限制和干员排除名单明确拒绝，其他已知不支持的战斗选项按入口校验拒绝。maxPlayTime 不是 Core 自动停止条件，由外部调用者负责终局裁决。

地图、路线、出兵、统计与关卡生命值的运行语义分别见 [Battlefield](battlefield.md)、[Navigation](navigation.md)、[Schedule](schedule.md)、[Statistics](statistics.md)、[Life Points](life-points.md)；地形机制见 [Terrain](terrain.md)，静态资料转换见 [Data](data.md)。验收见[关卡装配](verification.md#content-公共契约与接入)及[关卡测试](../../packages/battle/test/content/level/)。
