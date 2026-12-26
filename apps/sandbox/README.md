# ArkBattle Sandbox

沙盒用于单场演示和调试。战斗由 [arkbattle](../../packages/battle/) 推进，棋盘、状态投影与模型渲染使用 [arkbattle-web](../../packages/web/README.md) 的公开入口。当前的选人、出怪、自动布阵和双人首领演示仍由沙盒组织。卫戍协议正式对局规则归 [arkbattle-stronghold](../../packages/stronghold/README.md)。

## 启动

在仓库根目录执行以下命令。

```sh
git submodule update --init assets/arknights-game-data packages/web/vendor/aue packages/web/vendor/stronghold
npm ci
npm run dev
```

根命令先构建两个库。应用源码支持 Vite 热更新，修改库源码后需重新构建相应的库。已有库产物时可直接执行 `npm run dev -w arkbattle-sandbox`。完整静态构建和预览使用根目录的 `npm run build` 和 `npm run preview`。

`npm test -w arkbattle-sandbox` 会先构建两个库，再通过 Vite 加载沙盒源码运行测试。复用已有库产物时可运行 `npm run test:only -w arkbattle-sandbox`。

## 单场战斗沙盒

开发页默认随机选满本局的 8 个部署位并自动布阵。每位干员默认装备技能列表中的最后一个技能。开战前可以拖动棋子换格，点棋子改方向，拖回编队成为候补。底栏「选人和配置」可搜索所有已接入干员，按 ID 区分同名形态，调整精英化、等级、潜能、信赖、技能、专精和模组。选人界面按普通养成条件检查技能槽、技能等级和模组阶段。下调精英阶段、等级或信赖时，界面会调整不再满足条件的选择并提示。编队人数独立于部署位，支持单人和超过 12 人的编队。只有编队成员参与本局，候补也能提供编队效果。

自动布阵只摆干员。主人上阵后，底栏会显示可手摆的普通召唤物和剩余可放数量。装置可以放在主人任一侧，落点仍受地形、占格和各自的范围规则限制。同卡的多台装置可以分别移动或拖回底栏。移动主人或转向会收回失去合法落点的召唤物，撤下主人会收回全部所属召唤物。

点击「开始战斗」后，第 0 Tick 先部署干员，再部署手摆召唤物。两组各自从左到右、同列从上到下部署。布阵预览在独立的战斗分支上试放。开场免部署费用，正常消耗库存和部署位，同卡多次预摆无需等待冷却。战中可查看详情、暂停、调速、步进和回放。每个新 Tick 提交手动技能的发动请求，由 Core 在回技后判定，回放直接读取历史。观战模式不主动撤退、关技或补位。需要逐张投放或手动操作时，在战斗配置中选择「调试 · 手动部署」。

| 操作 | 结果 |
| --- | --- |
| 重新布阵 | 沿用本局配置、已编辑的站位及朝向，返回战前 |
| 选人和配置 | 按需加载所选干员及表数据。应用后保留仍合法的站位，原有站位全部失效时自动重排。取消则放弃编辑。只有「随机组队」会重新抽人 |
| 重新随机场景 | 更换种子，保留编队、固定选项和手编表 |
| 战斗配置 | 指定地图、回合、敌群或首领和无符号 32 位种子。相同数据版本、种子及选项可复现本局。场景抽样和战斗随机各自独立 |
| 首领回合 | 在「场景」选择双人首领战，沿用当前地图、编队和战斗方式。出怪表固定，切回普通回合可继续手编 |
| 编辑出怪 | 按名称或 ID 筛选敌人，添加、复制、删除或修改单组。改数量保留原间隔，其他组不变。手编锁定本表及路线集，恢复模板后重新按场景选项生成 |

地图和参考波次来自本仓国服表的 `act3autochess/V3_1_1/mode_multi_abyss`。沙盒按权重抽取一张 9×5 单人战区，等概率选择兼容的普通回合，再按权重选择敌群。第 1–7 和 8–13 回合各有独立候选池。固定出怪始终保留，仅替换地空匹配的占位组。低回合可能没有精英或特殊槽，以预告中的实际名单为准。

参考波次按原表战力和系数换算数量，替换组就近取整、半数取偶并限制在 1–5 名，按原组时间窗分配间隔。手编和预设都按每只敌人的绝对秒数转 Tick，同刻按表中行序出场。单场最多展开 10,000 名敌人。自定义仅列出可独立入场的敌人，保留其等级、计数和漏怪扣血规则。地图和敌人数据由 [开发插件](sandbox-data-plugin.mjs) 从仓库原表读取，无需另建数据库或启动后端。

### 友方支援

在「战斗配置 → 场景 → 友方支援」选择[炎佑](../../docs/content/enemies/act1autochess/yan-guardian.md)、[不眠雪山](../../docs/content/enemies/act3autochess/sleepless-mountain.md)、[一个小节或一个乐部](../../docs/content/enemies/act3autochess/leithanien-summons.md)、[模拟宝藏](../../docs/content/enemies/act3autochess/simulated-treasure.md)。默认关闭。选中后，开局在靠近我方战区中心、可通行且可部署的空格预置一个等级 0 本体。双人图只在左半场选择起点，追敌可越过中线。

这些单位使用 Enemy 控制器和友方阵营。预览与正式战斗使用同一初始场地，不占手牌、部署位或敌方统计。宝藏所在格在其存续期间禁止部署。手编出怪表按战斗定义排除友方。演示只提供本体及自身天赋，未注入盟约成员和强化，不模拟召唤门槛、经济与存活奖励。

### 首领回合

在「战斗配置 → 场景」选择第 14 或 15 回合，再选择首领。首领战使用[终极模拟的表定生命](../../docs/research/cases/115-unit-hud.md#巨型首领与卫戍战斗条)，保留关卡对其他属性和技能的覆写。普通回合手编同一敌人时仍用基础资料。

| 回合 | 首领 | 模板 | 生命上限 | 战场行为 |
| --- | --- | --- | ---: | --- |
| 14 | [假想敌：胄](../../docs/content/enemies/act1autochess/simulated-armor.md) | h07_01 | 6,501,000 | 发射可击落的追踪弹，召唤妖怪 |
| 14 | [假想敌：铳](../../docs/content/enemies/act1autochess/simulated-hunter.md) | h07_02 | 3,037,500 | 两侧巡逻，连续射击加速 |
| 14 | [假想敌：管](../../docs/content/enemies/act1autochess/simulated-pipe.md) | h07_03 | 6,615,000 | 召唤余音，三连射 |
| 14 | [盐风主教昆图斯](../../docs/content/enemies/act18d3/quintus.md) | h07_04 | 6,555,000 | 原地召唤[子代](../../docs/content/devices/tentacle.md) |
| 14 | [阿利斯泰尔，帝国余晖](../../docs/content/enemies/act37side/alistair.md) | h07_06 | 5,827,500 | 投放及回收装备 |
| 14 | [“萨米的意志”](../../docs/content/enemies/rogue-3/will-of-sami.md) | h07_07 | 6,666,000 | 按列攻击，套索束缚 |
| 14 | [假想敌：械](../../docs/content/enemies/act3autochess/simulated-machine.md) | h07_08 | 3,990,000 | 投放量变之械，半血召甲 |
| 14 | [假想敌：茧](../../docs/content/enemies/act3autochess/simulated-cocoon.md) | h07_09 | 6,225,000 | 分侧齐射，网弹落地结茧 |
| 14 | [假想敌：鳍](../../docs/content/enemies/act3autochess/simulated-fin.md) | h07_10 | 3,465,000 | 两侧巡逻，受阻破盾 |
| 14 | [矩兽](../../docs/content/enemies/rogue-5/ju-beast.md) | h07_11 | 2,486,250 | 两侧巡逻，受阻发动范围攻击 |
| 15 | [假想敌：胄（强化）](../../docs/content/enemies/act1autochess/armor-hand.md) | h08_01 | 10,773,000 | 剑锤交替出击，受伤传给首领 |
| 15 | [假想敌：铳（强化）](../../docs/content/enemies/act1autochess/hunter-spring.md) | h08_02 | 8,073,000 | 双铳与三簧连线、追逐 |
| 15 | [假想敌：管（强化）](../../docs/content/enemies/act1autochess/simulated-pipe.md) | h08_03 | 14,079,000 | 管与弦分别召唤两种形态的余音 |
| 15 | [假想敌：械（强化）](../../docs/content/enemies/act3autochess/impact-machine.md) | h08_04 | 8,229,375 | 发射双甲，连线降低攻速，击退任一甲至首领处解除 |
| 15 | [假想敌：茧（强化）](../../docs/content/enemies/act3autochess/binding-cocoon.md) | h08_05 | 10,644,750 | 毒性齐射、捕食与单侧酸雨 |
| 15 | [假想敌：鳍（强化）](../../docs/content/enemies/act3autochess/simulated-fin.md) | h08_06 | 8,196,875 | 两侧巡逻，连锁攻击及落雷 |

同一张地图的 `sub_01` 提供普通战区，`sub_03` 提供双人战区。后者保留原表列 2–18、行 1–6（左下角起算）的地形与预置，背包格按禁区处理。左右地形取自原图，工事与射击台按该子图独立登记。切换战区时保留左侧合法站位和朝向，自动布阵只使用左侧。仍由一个玩家控制一队干员，手动调整可以使用两侧合法格。

[首领波次](src/boss.ts)沿用原表出兵与路线。小怪经传送口换边，预览在传送处断开。首领不能走入蓝门，巡逻只预览实际往返路段。沙盒保留回放和步进，不在 120 秒自动结算。

[首领模板](sandbox-prepare.mjs)的 `local` 动作全部保留，出兵时间沿用关卡延迟和间隔。移动方式取关卡覆写后的敌人资料，圣杯、剑和锤按飞行处理。剑与锤只预览停靠点，发射时才确定落点。两版胄和强化管受到致命伤害时会保留 1 点生命，沙盒按[训练规则](../../docs/research/cases/115-unit-hud.md#巨型首领与卫戍战斗条)使其退场。

械与茧均为单体首领。械从原表分支投放双甲和左右两路量变之械，量变之械沿场地两侧的出口前进。击破淤困之茧会解除干员控制。冲击之械的方向和发射命令来自父体，手编列表不单列。普通回合手编首领时没有首领场景专用的召唤分支。

[双体首领](src/boss-pair.ts)按同组两席启动一次 `boss_battle_multi_player`。右侧没有自动布阵，仍有第二只首领。第 15 回合右鳍在 0.1 秒出生，左鳍在 1 秒出生。预览包含分支，战斗进度只统计主波次。两体均有完整生命上限，后出生的一体补齐此前受到的伤害。沙盒用 HP 调整即时同步每次伤害后的剩余生命，避免再次触发受击。顶部共用一条进度，不模拟网络同步、其他战场的伤害或局外强化。

沙盒未接入活动强化、联防和跨回合运营。M09 隐匿模块、M12 优化模块、预置工事和射击台使用 [Content 地形规则](../../docs/architecture/terrain.md)。M05 风机、M10 炮击及符文暂未模拟，预览会标明。

[沙盒准备脚本](sandbox-prepare.mjs)负责战区裁切和玩法筛选，使用 [ArkBattle 内容构建工具](../../docs/architecture/build.md)生成可按需加载的干员、敌人家族和地图。沙盒自行维护[干员选项](operator-catalog.mjs)和[可独立出怪的敌人列表](enemy-catalog.mjs)。切换到删除或重命名过内容目录的分支时，须同步清理旧的引擎编译产物并重新构建。

出怪表使用轻量目录。路线预览加载所选地图和预置资料，修改草稿无需加载新敌人。应用场景时按实际出怪 ID 加载家族及其派生资料，加载成功后按原行序同步解析。取消或继续编辑会丢弃尚未完成的结果。重开沿用已解析的计划。

## 可选本地素材

下载并解压 [Stronghold-Protocol v0.4.2](https://github.com/sganggs/Stronghold-Protocol/releases/tag/v0.4.2) 完整包。在仓库根目录将 `assets/media` 链接到解压后同时包含 `data/` 和 `public/` 的目录，随后启动或重启沙盒。

```sh
ln -s /path/to/Stronghold-Protocol assets/media
```

其他来源也可按相同布局提供兼容的索引和素材。沙盒仅读取以下部分。

```text
assets/media/                 # 被 Git 忽略
  data/
    assets.json               # 模型和界面图片清单
    local-assets.json         # 可选的本地模型索引
    enemies.json              # 仅读取 modelScale / modelScaleY
  public/assets/              # 清单引用的素材
    local/fx/                 # 可选的 index.json、textures.json、prefabs/ 和 tex/
```

沙盒兼容 Stronghold-Protocol v0.4.0 至 v0.4.2 的资源清单，镜匠和截云的模型与选人图片从 v0.4.2 开始提供。缺少素材不影响干员出现在选人列表中。

沙盒通过独立的 `artwork.json` 索引按需加载本地清单中的头像、立绘和图标。缺图时保留职业图标或文字。站位与拖动预览共用战斗模型，预览只播放待机动画。界面图片均不写入公共 Spine 模型接口和构建产物。

[Spine 插件](spine-assets-plugin.mjs)可从 `public/assets/local/fx/index.json` v3 提取各模型的发射点、受击点和弹道指定的特殊挂点。挂点随模型清单加载，程序化弹道也可以使用。缺少索引时保留原有模型和胸口定位。

沙盒从仓库的 `assets/spine-bindings/` 生成清单中的单单位绑定地址，预加载或创建模型时只请求对应单位。更新绑定后重启开发服务器或重新导出静态素材。[纯特效本体表](../../assets/fx-bindings/unit-bodies.json)由沙盒单独提供为 `/unit-bodies.json`，启动时与立绘索引并行加载。即使没有链接本地素材，这类单位仍显示地面圆环。

[特效插件](fx-assets-plugin.mjs)在开发和预览时提供 `/__arkbattle-fx/manifest.json` 和按单位拆分的 `bindings/<id>.json`。布阵时根据本局编队、召唤物、预置单位和出怪波次预加载模型、弹道、起手与持续特效，同时准备通用伤疗和当前地图的地块特效。每名干员按自己装备的技能预加载对应特效。更换配置后按新名单重新准备。

沙盒构建时按敌人 ID 和本局可用等级收集派生敌人，合并场景显式登记的装置。预设波次、手编波次与 Boss 场景均从出场单位递归补齐召唤链，已登记的单位只预加载一次。

自动战斗只准备已上阵干员对应朝向的模型，调整布阵后按需补载。手动调试会准备编队干员的正反面模型。点击开始战斗后，沙盒等待本局预加载完成再推进首个 Tick。可以返回布阵或跳过等待，跳过后资源继续在后台加载。模型和特效可以分别缺省，缺失时保留棋盘、程序化弹道与原有战斗反馈。支持范围见[弹道与可选特效](../../packages/web/README.md#弹道与可选特效)。

只提供本地清单内登记且实际存在的资源。开发与预览服务器通过 [Vite 插件](spine-assets-plugin.mjs) 生成索引，默认静态构建不复制本地素材。需要独立托管时可[显式导出静态素材](../../packages/web/README.md#可选静态素材导出)。自托管清单和模型格式见 [Spine 渲染](../../packages/web/README.md#可选-spine-38-显示)。
