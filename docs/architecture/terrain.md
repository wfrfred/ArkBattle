# Terrain

Tile 拥有地形定义、初始和当前空间属性；无宿主 Effect 作为地形控制器，保存接触记录；持续伤害、修正、限制和叠层归以 Unit 为宿主的 Effect。

## 地块与类型恢复

Terrain 在构造入口建立 Definition 与逐格 params 配对，不列举全部游戏地形。原始 Definition 的 `create` 接收具体 params；实例保存同一个 Definition，但将 `create` 的输入擦为 `never`，保留 `Terrain<P>` 返回类型。Tile 保留静态 terrain／initial 和当前 State；稠密不可变 Tiles 保存并查询普通 Tile，原始 Definition 和实例持有的 Definition 均可按对象身份恢复精确参数类型，普通属性更新不修改定义。

当前地图是地块属性唯一权威，不另存 tileStates。完整 Tile 更新校验新步行代价，WALK 通行资格或步行代价改变时重建 WALK 基础图，FLY 通行资格改变时重建 FLY 基础图；保留各模式 Overlay 和未受影响的 ModeState，再维护 Blocking。Content 调用战斗完整入口，不直接改底层图。

高度、可部署类型、通行类型与 allowsBlocking 是不同事实。显式 tile_blockable 优先决定初始阻挡许可，无配置才按原始高地回退；Blocking 消费当前许可，不用当前 elevation 再否决显式允许。相关原生依据见[地形研究](../research/03-space-units-and-mechanisms.md)。

siteCondition 是单个条件身份或 null，null 不等于普通场地条件。创建单位时由 Content 的 `acceptsUnitPlacement` 判断是否支持；Content 关卡装配将原始位值转换为 normal／deepsea／tide／night／brokenWalkway。后者目前仅接场地许可，完整步道切换和坠落尚未接入。

## 地形控制器

控制器使用 `Definition<TerrainControllerState, null>` 表达独立的全场效果，开场通过 `Battle.initialEffect({ definition, expiration, resistable, durable, enabled })` 加入 `initialEffects`，由 Battle 安装；运行中通过 `effect.install(battle, null, definition, initial)` 安装，此时显式提供完整 Initial。Content 的 [地形控制器工厂](../../packages/battle/src/content/terrain/controller.ts) 提供具体程序；indices 为 null 时扫描全部对应地形，数组时仅扫描指定地块。宿主修正中无对应修正的字段为 null。控制器沿用 [Effect](effect.md) 的登记、状态修改、启停、推进和移除，并可作为其他 Effect 的 Lifetime 依赖，不另建生命周期协议。控制器使用独立的 `terrain/<kind>/controller` 机制 ID，不与宿主 Effect 共用 ID，也不以关卡原始配置的标识覆写机制 ID。

## 地形接触与调度

Runtime 统一在 Effect 阶段推进所有 Effect，该阶段早于 Movement；地形控制器在 ACTIVE 时每 Tick 检查接触，读取当前身体位置，要求 Unit 为 ACTIVE 且空间存在，不用 Occupancy 代替接触。移动带来的接触变化在下一 Tick 的 Effect 阶段处理。这是项目的统一调度选择，不要求复刻原生的 Tick 内执行先后或纯资格检查的采样间隔。

轮询维护进入、离开和持续接触，并每次重判动态资格：活性源石、沼泽、深水、地穴和优化模块要求地面，隐匿模块优先读取移动模式，烟雾允许空中。单位离场时，其 Effect 随宿主 Lifetime 结束，地形在下一 Tick 清理接触记录。轮询不捕获同 Tick 所有中间位置，也不复刻 Unity 对象交错。

同一控制器可管理参数不同的多格；关卡配置的控制器负责其沼泽／深水，静态装配排除重复管理。关卡程序可按 Effect 的生命周期操作安装、启停和移除控制器。

## Content 行为

装置按 Occupancy 登记格改写地块，离场仅恢复自己拥有的字段至 initial，保留其他当前字段；没有通用撤销栈。射击台在 Support 配对中登记乘员的阻挡限制，禁止阻挡 GROUND 目标，不改 allowsBlocking，详见 [Occupancy](occupancy.md)。

walkCost 是最终有效代价。普通装置阻碍为 1000，真实地穴固定 1,000,000，不用任意 max 叠加或 hole-like 状态替代地穴身份；导航与部署统一消费当前属性。原件和推导见[地形研究](../research/03-space-units-and-mechanisms.md)。

- 活性源石每次入格尝试安装独立 Effect，安装失败时同格不重试。相邻同参数格也分别登记，离格保留。绝对期限从入格算起，被覆盖仍流逝，停留到期不重装。同组优先级为 `roundToEven(1000 × (attackBonusRatio + attackSpeedBonus))`，高者生效，同级先安装者生效。[周期计时器](effect.md#周期与世界时间)仅在 ACTIVE 时以步长 1 推进，首次等待一秒，被覆盖时暂停周期，恢复沿用余量且不补发。
- [晦明地块](../../packages/battle/src/content/terrain/yin-yang.ts)的 `dynamic` 取 0 为阴、1 为阳。地面、DEFAULT 类我方单位入格获得该身份，离格撤销。双方均有身份时，来源按该格黑板的同色或异色倍率修改公式威力。[“自在”](../content/enemies/act16d5/free.md)先结算十字伤害，再翻转格子。全场 Effect 仅记录相对初值反转的格子索引，空格也可翻转。当前接触者同步换色，后入场者读取翻转结果。
- [晦明切换格](../research/evidence/enemy-e2-b-20261211/holder.json#L773)只在普通地面敌人入格时反转已有身份，无色者不变。两类晦明控制器均逐格判断进入，即使相邻地块共用参数。客户端 26-11-27 的 `[uc]tiles.d4e70e.ab` 中，路、高台和切换格对应组件 690007160556006390、563965075028570071、−1939815130672209711。
- [巨蕈](../../assets/arknights-game-data/zh_CN/gamedata/excel/character_table.json#L435980)占用木墙格，按[技能表](../../assets/arknights-game-data/zh_CN/gamedata/excel/skill_table.json#L369849)给十字相邻的普通我方单位增加 150 防御。项目按同组不叠加处理。[砍伐](../../packages/battle/src/content/devices/wooden-wall.ts)使巨蕈死亡，清除防御光环，空出的格子由[木桩](../../assets/arknights-game-data/zh_CN/gamedata/excel/token_table.json#L121)占据。两者均为不可撤退的装置。客户端 `btl_pfb_tokens_0.d11d90.ab` 的 Trap 组件分别为 −7404270890182184810、−6745629713687645861。
- 烟雾为受选类别为 DEFAULT 的我方单位安装标准隐匿，离开撤销；阻挡不破隐，也没有三秒恢复延迟，空中同样受益。
- [隐匿模块](../../assets/arknights-game-data/zh_CN/gamedata/battle/buff_template_data.json#L405088)（`tile_duel_grassland`）为双方具有受选能力的步行单位提供标准隐匿。没有移动能力时按地面资格判定。敌人被阻挡期间获得[隐匿免疫](../../assets/arknights-game-data/zh_CN/gamedata/battle/buff_template_data.json#L405383)，解除阻挡立即恢复隐匿。我方阻挡不破隐。离格撤销地块提供的效果。
- [优化模块](../../assets/arknights-game-data/zh_CN/gamedata/battle/buff_template_data.json#L404893)（`tile_speedup`）为存活的地面干员和召唤物增加攻速，为存活的地面敌人乘算最终移速。装置不享受加速。M12 的[黑板值](../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act3autochess/level_act3autochess_m12/level_act3autochess_m12_sub_01.json#L766)分别为 +25 和 ×1.5。进格安装独立、无限期、不叠加的加速。模板中两项均为 `_isDerivedBuff=false` 且 `_finishDerivedBuffIfParentFinish=false`，所以离格只结束接触，保留加速。重入后原地清洗，下次接触轮询仍能重新获得加速。
- 烟雾、隐匿模块、优化模块、沼泽与深水按连续接触处理。安装失败时每 Tick 重试；成功后，换到持有同一参数对象的地格保留原宿主 Effect，参数对象改变时撤销旧实例再尝试安装。
- 原生沼泽 0.1 秒清理检查和深水 0.2 秒资格扫描不作为独立周期或离格保留期限。宿主 Effect 在自身 `initialize(battle)` 读取当前 Tick，初始化周期起点；沼泽一秒叠层、深水一秒伤害的真实输出周期均保留。沼泽的重量门槛与叠层周期是独立参数，重型敌人按内容取得双层。沼泽宿主 Effect 停用时撤销修正，不清除已累积层数或下一次计时；重新启用时立刻按已累积层数恢复修正，沿用原有计时。
- 活性源石 HP 周期伤害为 ENVIRONMENT，敌方深水为 DAMAGE；均禁本笔 HIT 而保留正常接收／Applied，不把地形、无来源或周期一概等同流失，见 [Resource](resource.md)。
- 子 Effect 因 `CLEARED` 结束时，控制器只撤销指向该实例的接触记录；下次 Tick 若仍满足地形接触资格便重新安装，重置实例状态、计时。普通净化（PURIFIED／Anti）、自然到期及其他结束原因不自动撤销接触记录，连续的同参数接触不重新施加已经结束的子项；新的实际接触仍按地形原规则处理。不重播 Unit 入场或新增 Core 通知。
- 停用控制器时，`onDisable` 清除接触记录并撤销烟雾、隐匿模块、优化模块、晦明地块、切换格、沼泽与深水的接触 Effect。接触 Effect 还绑定控制器 Lifetime，控制器移除时仍存续的依赖在依赖结算阶段结束。活性源石的 Effect 与优化模块发放的加速不绑定控制器 Lifetime，离格、控制器停用或移除后保留，按自身期限结束。
- 地穴由内容判断坠落资格并完整移除 Unit，空地变化在后续接触轮询重判。控制器只在同步移除期间登记当前坠落者的接触。死亡派生在 removing 中用 [isFalling](../../packages/battle/src/content/terrain/controller.ts) 区分坠落与同格的其他死亡，不按击杀者推断。

各地形的进入、周期与资格调用链见[原生短链](../research/03-space-units-and-mechanisms.md#51-进入周期与资格的原生短链2026-11-10-补核)。当前支持和更多地形缺口见 [Tactical 语义](semantics.md)，独立结果的集中验收见 [Verification](verification.md)。
