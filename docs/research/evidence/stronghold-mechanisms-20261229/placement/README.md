# 整备供给与战斗占位对照

国服 `act3autochess`，规程 `V3_1_1`。本页分列已有客户端证据、原表文件统计和 ArkBattle 历史实验。后两项不能独立判定本季预摆名单、倒地格归属或脚本优先级。

## 客户端证据边界

沿用[案例 117 的 §2.4、§4.2–4.3](../../../cases/117-stronghold-preparation-and-battle.md)及其选择器。

- [位置复核与补手牌](../../stronghold-board-20261226/selectors.json#L608)按主人实例核算剩余量，移动后还查当前格和主人范围。[战斗数据装配](../../stronghold-board-20261226/selectors.json#L745)允许多个预摆位置共用同一张召唤卡。预摆上限和开战库存是两项条件。
- [建造校验](../../stronghold-board-20261226/selectors.json#L1000)在阶段与区域检查后查询 Dummy，存在时比较双方战斗数据的 `uniqueId`，相同仍需通过普通建造或重叠条件。[技能选格](../../stronghold-board-20261226/selectors.json#L1039)另查棋盘索引及格上角色，仅证实该入口。
- [销毁与替补](../../stronghold-board-20261226/selectors.json#L1076)区分棋子类型，回补依赖本场位置和方向，替补成功才交换位置。尚不能将干员倒地 Dummy 推及每只预摆召唤物或战中自动生成物。

## 原表地图统计

[统计脚本](maps.py)递归扫描 `assets/arknights-game-data/zh_CN/gamedata/levels/activities/act3autochess`，只计有非空 `mapData` 的对象。地形按地图引用的格子计数。平台按 `predefines.tokenInsts` 计数，以 `map[-1-row][col]` 取底格。[原输出](maps.txt)末行按每份文件内的种类去重。100 份含主图与子图，不能相加推算单局触发次数。

| 系列 | 命中文件 | 主图、子图 01、02、03 的数量 | 配置 |
| --- | ---: | --- | --- |
| m02 | 4 | 40、4、8、8 | 隐藏的 `trap_1106_achplat`，底格 `tile_road / ALL` |
| m03 | 4 | 两类各 20、2、4、4 | 可见平台，底格分别为 `tile_floor / NONE` 与 `tile_fence_bound / ALL` |
| m04 | 4 | 20、2、4、4 | `tile_infection / ALL` |
| m06 | 4 | 30、3、6、6 | `tile_mire / ALL` |

共 8 份有平台。隐藏标记未证明实际激活，底格属性未计运行时改格。扫描未匹配阵地区域、回合、宝箱出生点或脚本执行顺序。

## 历史适配实验

以下各节只描述 ArkBattle `66a57fbc5657a3fc857e789300052888ff728323`。[原脚本](check.mjs)使用测试夹具、Battle 和 Web 构建产物，[原结果](results.txt)包含断言之外的打印值。源码定位均以该提交为准。两位供给样本均精二 90 级、潜能 1、信赖 100、第一技能 10 级、无模组。

| 样本与条件 | 旧项目观测 |
| --- | --- |
| 夜莺两张同配置主人卡，主人无技能和生命能力，使用实际鸟笼供给 | 各得一张笼卡。空格无向查询均通过，指定朝向或占用格失败。移除首位主人后仅第二张可用。未实放鸟笼。两次免费部署仍留下两条历史 |
| 伺夜在 [3,1]，实际射程与低地限制，注入无生命能力的狼群 | 查询 [1,1] 和 [5,1]，朝右为假、真，朝左为真、假。实放后撤主会移除狼群 |
| 独立空钩子占位直接入场，占 OCCUPANT，无阵营、职业、生命、阻挡、目标或部署登记 | 拦同槽部署，无部署历史。脚本在分支手动移除后，普通报价校验失败，原状态仍占格。免费报价成功，分支先离场再入场。没有验证原生身份匹配或自动回滚 |
| Web 与人工 2×2 地形，推进 32 Tick | 默认快照 OTHER、NEUTRAL、在场。感染和泥沼各挂一个效果。另加 Presence 并在采样前 disappear 后仍占格，快照不在场，两种效果均无，仍发入场及消失事件 |
| 构造同格平台和模拟宝箱 | 平台先后两种顺序均配对。平台先撤以 DEATH 清占位。宝箱以 SCRIPT 清占位，对已消失者也有效。另装单格实验监听后，平台撤离或宝箱退出能复建，封格期间不复建。该恢复由脚本添加 |
| 迷迭香与测试术师 | 两名稳定术师时插拔占位，攻击值仍为 807.84、10.8、10，随机状态不变。另一分支仅一名术师消失，刷新前插入占位使攻击从 807.84 提前降至 748，无占位对照下一 Tick 才降至 748。未实测随机补选 |

## 历史供给路径静查

路径相对 `packages/battle/src/content/operators/`。按有对应选配时的代码路径计，入场手放共 14 名，另 2 名仅技能期间发卡。仅上表两名做了供给实验。

`resolver.ts:11–51` 交付主人卡及编队效果，子卡由入场逻辑产生。清空入场钩子会断供，保留完整钩子可能触发技能、天赋等业务，子单位空钩子也不排除被动和卡上逻辑。`common/summon-owner.ts:20–59` 优先取主人卡引用，回退单位引用，依赖部署归属和 ACTIVE 主人。查重还依赖各族主人标记与 token 标识。失去选卡资格本身不会清掉已占格单位。

`../../core/battle/deployment/deck/card/query.ts:38–153` 另查选卡、费用、库存、上限、禁放与占用。`operations.ts:55–121` 还查就绪并执行部署钩子及初始化，DEFAULT 卡零库存消耗报价仍可能触发冷却。下表默认要求 ACTIVE 主人、普通或空 siteCondition、部署位消耗 0。无向要求方向为空，有向要求非空。

| 族与源码 | 供给和落点 | 同路径关联业务与边界 |
|---|---|---|
| defender/sentry-protector/jessica-the-liberated/summons/card.ts:56-110 | UNIQUE 首次建盾。主人 hasDirection，正交相邻低地近战/ALL，无向 | unit.ts:21-45 注入技能 bonus。summons/unit.ts:126-159 还要主人 facing、side、skill、action，否则强退，且会转向、充能 |
| defender/sentry-protector/mechanist/summons/unit.ts:192-246 | token 非空才建 UNIQUE，已有跳过。低地 token.position/ALL，有向 | 同一 entered 还给主人加屏障。供给见 230–237。子入场第 93–149 行 绑定寿命、屏障，onManual 读主人激活技能、side、offense。s3/rush.ts:84-93,132-171 是脚本再落地 |
| medic/multi-target-medic/nightingale/unit.ts:63，summons/card.ts:21-85 | 有 cage 才发 DEFAULT，重入追加 count，保留 stockLimit/activeLimit。低地 cage.position/ALL，无向 | :55 提前构造真笼。summons/unit.ts:26-56 另有入场效果 |
| medic/chain-medic/mon3tr/summons/card.ts:49-95,111-154 | DEFAULT，已有且无在场、无库存才补 stock。主人 occupancy、resolveRangeTiles 与方向覆盖，低地近战/ALL，无向 | summons/unit.ts:87-127 入场暂停、离场解暂停补一与光环、流失混写。s3/assault.ts:169 改范围，s3/movement.ts:222 调 checkRange，主人 removing 有自再部署例外 |
| sniper/heavyshooter/pozemka/summons/card.ts:22-89,93-126 | UNIQUE 查重。远程/ALL，有向，无高度限制 | unit.ts:47 传打字机程序。S2 卡 beforeDeploy 清折扣、子 removing 调再部署。summons/unit.ts:60-87 绑定限时寿命 |
| specialist/push-stroker/weedy/summons/card.ts:17-70 | 有炮才建 UNIQUE，按 cannonOwner 查重。非 NONE，有向 | 技能传给子工厂。summons/unit.ts:60-88 主人绑定和定时移除独立 |
| supporter/bard/skadi-the-corrupting-heart/unit.ts:49，summons/card.ts:91-140 | 有海嗣才建 UNIQUE，已有跳过。非 NONE，无向 | summons/unit.ts:27-68 读主人技能并启动子技能，summons/card.ts:34-88 同步技能与合并范围，均非落点依赖 |
| supporter/artificer/device-supply.ts:27-46,74-147 | DEFAULT。重入清库存再补 initialStock、清冷却。谓词只验格存在及 siteCondition，Core 拦 NONE，不卡方向、高低地或 position | initializeSupply 接收 device，依赖 deviceOwner。catherine/unit.ts:58、roberta/unit.ts:42、stainless/unit.ts:58-76（随技能选设备）。护盾读主人生命与技能 catherine/summons/shield/effect.ts:74-77,214-224，技能补货 roberta/skill.ts:136、stainless/skill.ts:50,105,141 和回收 stainless/summons/support.ts:206 属战斗路径 |
| vanguard/tactician/card.ts:19-73,75-138 | DEFAULT 免费单份，重入重置库存和冷却。主人 occupancy、方向、resolveRangeTiles，禁已有 support，无向。vigil/unit.ts:74-78、mitm/unit.ts:60-64 限低地近战/ALL，closure/unit.ts:29-35、muelsyse/unit.ts:53-57 允许非 NONE | entered 内初始化，createUnit 注入，见 token.ts:64-86 的 tacticianOwner、OCCUPANT。removing 清援军。closure/unit.ts:67 的 onMark 和各族集结、复生、复制属于战斗路径 |

### 仅技能期间手放

- supporter/abjurer/silence-the-paradigmatic/s2.ts:29-49 启动仍有效才 issue，结束 recall。summons/nightlight.ts:31-59,63-127 UNIQUE 新建或补一，非 NONE 无向，结束移除并清库存。卡定义内联。子有 PASSIVE 庇护，空 hooks 仍会启动。
- supporter/ritualist/tragodia/s2.ts:35-74 自动 S2 启动后取 ownership.deployment，卡 Ref 存 activation，结束 withdraw。summons/instinct.ts:227-280 DEFAULT 单份，直接绑定 ACTIVE 主人 Unit，低地 position/ALL 无向。:159-193 入场读主人攻击，离场补货并引爆。

### 未计入手放供给的路径

- caster/splash-caster/dusk/summons/deployment.ts:25-45,70-88,125-183 与 sniper/flinger/rosmontis/summons/deployment.ts:45-93,156-189 入场建零库存卡，要求私有 quote，分别由攻击/绘制和技能选点部署。不能靠补库存开放。
- vanguard/strategist/silverash-the-reignfrost/opening.ts:140-150、summons/eye.ts:36-63 默认锁卡，s3/index.ts:127-147 选已有 occupant 赋标。vanguard/tactician/muelsyse/summons/copy.ts:59-83,178-186 借干员卡选流形复制，流形本体另有手放入口。guard/crusher/ulpianus/s3/card.ts:62-76、guard/fighter/bellone/card.ts:71-84、medic/chain-medic/mon3tr/s3/card.ts:76-83 改主人卡移动/返回，不新增手放卡。
- 直接生成或技能衍生，无独立手放入口。caster/mystic-caster/ebenholz/summons/unit.ts:235，caster/phalanx-caster/pramanix-the-prerita/summons/unit.ts:83，sniper/artilleryman/w/summons/unit.ts:226，guard/arts-fighter/vina-victoria/summons/golden-vow/unit.ts:108，guard/dreadnought/nearl-the-radiant-knight/s3.ts:131，guard/reaper/entelechia/summons/heartcandle/unit.ts:121-154，specialist/dollkeeper/kazemaru/s2.ts:156-181，supporter/ritualist/tragodia/summons/cage.ts:272，vanguard/tactician/{muelsyse/summons/split.ts:129,mitm/summons/wreck.ts:113}。

## 历史全局监听与候选筛选

路径相对 `packages/battle/src/`，O/ 表示 `content/operators/`，E/ 表示 `content/enemies/`。检查对象为上述裸占位，未登记刷怪统计、波次等待或扣点。所查监听未发现把它计作参战者、击杀或因缺字段抛错的路径。该结论不含地形，且全局通知可以改变其他单位的刷新时点。

### 直接可达

- core/unit/operations.ts:20–49,54–60,144–161。add 组合 register 和 enter。单独 register 已进入集合，enter 才发 UNIT_ENTERED 并先分发战场监听，再执行本体 hooks。正常移除先从集合删除，发 UNIT_REMOVED，最后把含原单位的 departure 交给全局监听。即使省略 enter，正常移除仍有全局通知。core/unit/query.ts:7–9 的 all 直接遍历 units.values()。core/unit/capability/presence/capability.ts:26–27 对没有 Presence 的对象返回 true。
- **迷迭香** O/sniper/flinger/rosmontis/talent.ts:27–42,49–91,96–109。stability 启用期间两个事件都不检查事件对象，直接 refresh。占位过不了 caster，正常候选和缓存一致时不会多抽一次。若真实术师的在场状态或可选性已变而缓存未刷新，额外通知可能提前更新攻击加成、消耗原选择或补选。仅在原 active 为假、进入选人分支且候选多于一人时调用 rng.int。上表的消失样本验证了提前重算，未证明真实关卡组合。
- content/common/aura.ts:37–49,123–134 的 entryAura 既接新入场又遍历存量，先判 eligible。例见 O/vanguard/strategist/silverash-the-reignfrost/pioneer.ts:56–65 的存活、阵营、职业和组别，O/supporter/decel-binder/angelina/talent.ts:28–35,114–120 的双方阵营、层与类别，E/act13d5/boilblood-knight/rage.ts:128–137 的同阵营和存活。缺少 Presence 本身挡不住扫描。

### 收到事件或进入候选，业务条件拒绝

检索 content 内 battle/unit-hook 的 16 个引用文件。其中 O/vanguard/tactician/rally-point.ts:2,166 只分发 rallyPointRevived。其余除上列两处外如下。未见 content 直接消费 UNIT_ENTERED / UNIT_REMOVED 字符串或直接遍历 battlefield.units。

| O/ 下的路径 | 阻断点 |
|---|---|
| defender/juggernaut/isolation.ts:64–86,99–113 | 入离场 accepts 都要求同阵营，邻居扫描还查职业，无法破坏孤立 |
| guard/centurion/estelle/talent.ts:31–46,66–75 和 medic/physician/warfarin/talent.ts:37–54 | 要求 DEATH、敌方、类别与范围，强行以死亡清理也不回血或回技力 |
| vanguard/tactician/closure/s2.ts:111–151 | 离场需再部署原因、归属和部署卡，入场还查职业，不记移动或退款 |
| vanguard/pioneer/flametail/team-dodge.ts:19–29,80–124 | 打标需归属、资格和卡。低优先级仍查效果，无对应标记不会消费 |
| vanguard/strategist/silverash-the-reignfrost/s3/index.ts:62–74,150–164 | 先查卡，另需存活、友方、占格与职业，不会仅因 Occupancy 被选 |
| vanguard/tactician/muelsyse/summons/unit.ts:42–55 | 需匹配供体卡且有技能 |
| defender/guardian/shu/talent.ts:108–122,142–150 和 specialist/dollkeeper/specter-the-unchained/talent.ts:25–44,90–101 | 入场和存量补挂均需部署归属及技能 |
| defender/guardian/blemishine/talent.ts:47–54,137–150 | ally 先查存活，再查阵营、类别、层，读职业前另有 hasProfession |
| defender/protector/bison/protection-aura.ts:177–186,219–230 | 存量和入场均查 hasVitality |
| caster/core-caster/eyjafjalla/talent.ts:83–109 和 caster/primal-caster/mantra/entrance.ts:62–76 | 前者先查攻击能力，后者先查路线，均短路 |

缺字段安全依据见 core/unit/capability/ 下 classification/side.ts:35–36、classification/profession.ts:33–43、classification/ownership.ts:38–44、vitality/query.ts:14–15。core/battle/deployment/query.ts:6–14 按引用查历史，无记录返回 null。

### 全量查询与人数判定

- O/defender/guardian/shu/talent.ts:222–245 先筛友方、存活及职业再统计职业。O/sniper/marksman/archetto/talent.ts:24–36 的搭档 some 要求存活友方狙击。O/guard/liberator/mlynar/talent.ts:115–119 在 take 计数前使用 content/common/targeting.ts:72 的 presentEnemy，要求存活、在场、敌方和 rank。E/act1autochess/simulated-hunter/companions.ts:23–31 先查家族 ID 再查存活和阵营。
- E/rogue-3/demonic-blade/black-fog.ts:96–112 先枚举全部引用，缺 side 直接跳过。E/act3autochess/binding-cocoon/bundling.ts:32–42 的同位置扫描可纳入占位，但 content/common/aura.ts:222–227,255–269 在写 contacts 前检查 eligible，需干员、类别、层与伤害资格。
- content/common/targeting.ts:83–89、E/common/targeting.ts:28、O/medic/direct-healing.ts:31 的常规候选受 core/battle/targeting/query.ts:35–88,135–144 保护。类别、层、伤害、治疗、范围各有能力检查，纯占位也没有 hitbox。E/common/aura.ts:11–15 的圆形范围同样先过 inRange。

### 未登记则不会结算

core/battle/state.ts:119–122 默认安装三类离场监听。core/battle/statistics.ts:17–32,35–50,57–64 只结算 pending 中的 Ref，total 由初始化传入。content/level/schedule.ts:236,252–256 配置刷怪策略，core/battle/schedule/operations.ts:39–40 及 E/act1autochess/simulated-pipe/summon.ts:43–44 显式登记。直接 add 不走这些路径。core/battle/schedule/operations.ts:293–311 只移除匹配的 waiting 引用，core/battle/life-points.ts:123–137 无 pending 则直接返回。

## 历史直接占格与地形读取

路径相对 `packages/battle/src/content/`，core 路径相对 `packages/battle/src/`。假设独立定义的 ACTIVE 占位，位置在对应格内。下列跨活动对象用于核对旧项目的读取条件，未证实同图、同格或同波次。

### 能改变占位生命周期的两处直接读取

- **模拟宝箱进入已有占位的格子时会清掉它。** enemies/catalog.ts:687 注册，enemies/act3autochess/simulated-treasure/unit.ts:79–108 在 entered 给宝箱自身安装 reserve，取出生位置。29–53 先改 placement=NONE、siteCondition=null，再无条件 SCRIPT remove 当前 occupant，不要求可部署、阵营、血量或光环接触。结束只还原地格属性，不复建占位。反向时序没有持续清场，后续普通部署会受 NONE 限制。
- **射击平台离场时会杀掉当时的占位。** level/predefined.ts:341–358 预置 trap_1106_achplat，devices/shooting-platform.ts:41–58,87–98 入场改高台远程格。只有同格且平台先离场才命中 100–111 → 33–39，按格重读 occupant 以 DEATH 移除，再恢复地格。level/activation.ts:73–76 仅接受 OCCUPANT，不能据此认定隐藏平台会激活。清场无 pair、side、Vitality 或 Blocker 前提。

### 同格与占点变更

- core/battlefield/unit.ts:61–115 按格分槽，同槽冲突抛错，异槽允许。core/unit/capability/occupancy/capability.ts:68–88 和 operations.ts:10–67 使双方 ACTIVE 时后进入者触发双向 pair，离场解配并可调用 support 回调。无 side 也会配对。单纯改索引与入离场回调是不同路径。
- 平台的 onOccupantAdded/Removed（devices/shooting-platform.ts:59–85）仅对 Blocker 加减限制，占位不会得到限制。占位先撤不会由这两个回调带走平台。common/effects/platform.ts:13–44 的 keep 标记不拦上述按格清场，未发现 content 调用 excludesDeparture。
- 另一真实 SUPPORT 是 trap_156_dsshell。enemies/catalog.ts:665，enemies/act34side/nucleus-breeder/summons/unit.ts:35 接入 shell.ts:48–77。子体 DEATH 所在低地、walkCost=1、可通行、无 support、无地图 marker 即可留壳，已有 occupant 不阻止。若据点格本身带 marker，这条路被排除。壳只给自身装被动（shell.ts:22–45，enemies/mechanics/seaborn-shell.ts:4–8），无占用回调、无连带删除。
- **隐藏激活会被占位挡掉并返回 true。** level/activation.ts:41–58 只替换同一 definition 对象，异定义占位原样保留，预置对象不生成。与宝箱的抢格策略相反。

### 地形会产生接触状态

- level/map.ts:298–313、level/create.ts:164–168、level/predefined.ts:360–368 分别接入 tile_infection 和带 trap_098_mire 控制器的 tile_mire。terrain/controller.ts:47–48,97–119 扫全场 ACTIVE，按世界坐标判格，缺 Presence 仍 present（core/unit/capability/presence/capability.ts:26–27），缺 Layer 按地面。只隐藏 occupancy 查询无法避开。
- 感染 191–233 会建立接触并安装限时效果，泥沼 450–458 会持续接触。terrain/effects.ts:167–198,233–296 会跑计时、泥沼按非敌分支每次加一层至上限。60–103 的能力检查挡住实际属性改动与扣血。可观察的是额外效果和状态，不是死亡。
- 其余地形由阵营、Targetable 或 living 等筛掉（terrain/controller.ts:51–77,369,406–448,460–483，core/unit/capability/classification/side.ts:35–36）。

### 直接读 occupant 的业务分类

- 未见裸占位能通过干员或活体筛选。operators/vanguard/strategist/silverash-the-reignfrost/s3/index.ts:62–76,130–146 先验 living、友方及职业，执行再读。operators/supporter/artificer 下 roberta/summons/machine/effect.ts:175–188 和 catherine/summons/shield/effect.ts:243–258 均验友方、职业、类别、存活。enemies/act37side/alistair/equip.ts:36–49,65–68 拒绝在该格掉落装备，不会让占位接装。
- 特定对象复用有身份门槛。operators 下 vanguard/tactician/muelsyse/summons/split.ts:59–76 验 isFlow，caster/splash-caster/dusk/summons/deployment.ts:169–176 验 tokenId 和生命，supporter/ritualist/tragodia/summons/cage.ts:263–266 验 owned。caster/phalanx-caster/pramanix-the-prerita/tiles.ts:21–30 允许普通占位格积雪，但 snow.ts:37–53 的 END 满层召唤会被占位拦住。
- 空格筛选和位移会真实受阻，例如 operators 下 sniper/artilleryman/w/s2.ts:38、specialist/dollkeeper/kazemaru/s2.ts:55、caster/mystic-caster/ebenholz/s2.ts:43、defender/sentry-protector/mechanist/s3/rush.ts:88–92、guard/fighter/bellone/s3/movement.ts:86–89,138–140、guard/crusher/ulpianus/s3/movement.ts:77–86、medic/chain-medic/mon3tr/s3/movement.ts:43–50。

## 仍待核实

- 哪些本季选配实际允许预摆，尤其是仅技能窗口供给的对象。历史代码的 14 加 2 不能回答这个问题。
- 倒地格与平台、宝箱、隐藏激活点、地形或地图标记是否在具体回合重叠。重叠时原生是否清场、跳过、延迟或恢复，单纯改格而无离场通知时如何处理。
- 普通部署、卡式召唤、直接选空格及支撑物是否共享禁格规则。历史监听实验也未证明原生有相同的天赋刷新或随机数变化。

## 固定版本复核

从当前仓库根目录执行。下例使用本地已有 Git 对象，在临时基线工作树按 gitlink 导出原表。地图复核仅需 Python 3。归档时固定了统计脚本末行的键顺序，便于直接比较输出。

```sh
set -eu
archive="$PWD/docs/research/evidence/stronghold-mechanisms-20261229/placement"
base=66a57fbc5657a3fc857e789300052888ff728323
tree=$(mktemp -d)
git worktree add --detach "$tree" "$base"
data=assets/arknights-game-data
test "$(git rev-parse "$base:$data")" = 9a71210244df6a1db918b9637a43418c4727a5fd
mkdir -p "$tree/$data"
git -C "$data" archive "$(git rev-parse "$base:$data")" zh_CN/gamedata | tar -x -C "$tree/$data"
(
  cd "$tree"
  python3 "$archive/maps.py" > maps.actual
  diff -u "$archive/maps.txt" maps.actual
)
```

历史脚本的相对导入要求从基线根目录下两层运行。继续在同一 shell 执行，需已有两个 vendor 子模块的固定提交及锁文件所需 npm 离线依赖。基线声明 Node.js `^22.13.0 || >=24.0.0`。原运行环境的小版本未记录，控制台换行和对象打印格式可有差异，以脚本断言及各字段值为准。

```sh
for dep in packages/web/vendor/aue packages/web/vendor/stronghold
do
  mkdir -p "$tree/$dep"
  git -C "$dep" archive "$(git rev-parse "$base:$dep")" | tar -x -C "$tree/$dep"
done
(
  cd "$tree"
  mkdir -p tmp/placement
  cp "$archive/check.mjs" tmp/placement/
  npm ci --offline
  npm run build:web
  node tmp/placement/check.mjs > tmp/placement/results.actual
  diff -u "$archive/results.txt" tmp/placement/results.actual
)
```
