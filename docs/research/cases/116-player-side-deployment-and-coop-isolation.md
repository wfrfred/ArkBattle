# 116 · 多人同场的部署资源归属与跨玩家交互

2026-12-22 整理。依据仓库既有 Windows PC 客户端静态归档、[游戏数据镜像](https://github.com/Kengxxiao/ArknightsGameData/tree/9a71210244df6a1db918b9637a43418c4727a5fd/zh_CN/gamedata)中的关卡与 XLua 脚本，以及 PRTS 的社区记录。镜像为国服 2.8.01，客户端方法与地址以各归档的输入指纹为准。本次未运行客户端，未核验线上联机热更。

**结论**　费用余额与回复进度、牌组和部署位均有按 `Torappu.PlayerSide` 分别处理的原生路径。同场的两名友方玩家可以拥有独立的部署资源。单位的敌我阵营、玩家归属和地图层是三个不同的判断条件。具体技能能否跨玩家作用，还取决于该技能使用的选择器与配置。

## 1. 原生证据

### 1.1 费用与回复计时

`BattleCostManager` 分别维护 [`m_costStatusDict` 和 `m_costTimerDict`](../evidence/deployment-recovery-20261101/negative-dp/negative-dp.json#L8236)。[费用写入](../evidence/deployment-recovery-20261101/negative-dp/negative-dp.json#L6159)和[更新](../evidence/deployment-recovery-20261101/negative-dp/negative-dp.json#L7024)可按玩家侧定位账户和计时器。上限查询另见[费用上限原件](../evidence/dp-cap-20261122/native.json)。

`BattleController` 的余额读写、上下限修改及计时修正接口有显式的 `PlayerSide` 参数，见 [`ModifyMinCost`](../evidence/resource-mechanisms-20261114/life/inventory.json#L13652)、[`AddCostTimerModifier`](../evidence/resource-mechanisms-20261114/life/inventory.json#L14532) 与 [`ModifyMaxCost`](../evidence/resource-mechanisms-20261114/life/inventory.json#L14711)。[计时进度查询](../evidence/resource-mechanisms-20261114/life/inventory.json#L13760)另有只接收布尔参数的重载，调用者并非总要显式指定玩家侧。

### 1.2 牌组、牌序与选卡

[`_GenerateDeckDict`](../evidence/deck-selection-20261213/native-sideeffects.json#L1185) 将同一个 `playerSide` 用作 [`Deck..ctor(playerData, options, playerSide)`](../evidence/deck-selection-20261213/native-sideeffects.json#L1506) 的参数和[牌组字典](../evidence/resource-mechanisms-20261114/life/inventory.json#L9340)的键。`Deck` 和 `Deck/Card` 均提供 [`get_playerSide`](../evidence/counsellor-deck-20261211/native-call-names.json#L9)。

[`SortDeckRuntime(side, sorter)`](../evidence/deck-selection-20261213/native-sideeffects.json#L2773) 按侧取牌组，再读取其卡牌列表。[恢复隐藏牌](../evidence/deck-selection-20261213/external.json#L254)与[按 ID 藏牌](../evidence/deck-selection-20261213/external.json#L569)也先取 Deck，再在该牌组内操作。[`BattleController` 接口清单](../evidence/resource-mechanisms-20261114/life/inventory.json#L11257)另列出 `GetDeck(PlayerSide)`、`GetDeck(Entity)` 和 `ForeachActiveDecks`。编队增益的覆盖范围要看具体程序取了哪份 Deck，或是否遍历多个 Deck。

### 1.3 部署位上限与占用

`BattleController` 保存 [`m_characterLimitDict`](../evidence/blocking-timing-native-20261023/driver/BattleController.json#L449)，[`ModifyCharacterLimit`](../evidence/resource-mechanisms-20261114/life/inventory.json#L14799) 接收玩家侧参数。[`Deck/Card` 验位](../evidence/deployment-exit-limits-20261122/native.json#L4867)先读取卡牌的 `playerSide`，再调用 [`GetRemainingAvailableCharacterCnt`](../evidence/deployment-exit-limits-20261122/native.json#L2287)。该方法读取本侧上限，减去同侧的 `UnitManager.GetPlayerCharacterCnt`。占用变更见 [`SetPlayerCharacterCnt`](../evidence/deployment-exit-limits-20261122/native.json#L9185)。

两期关卡样本的 `options.characterLimit` 相同。该字段只给出关卡配置值，单凭表值无法确定每名玩家实际获配的额度。

| 样本 | act1autochess | act3autochess（规程） | characterLimit |
| --- | --- | --- | --- |
| 常规 | [01](../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act1autochess/level_act1autochess_01.json) | [01](../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act3autochess/level_act3autochess_01.json) | 8 |
| 首领 | [h07_01](../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act1autochess/level_act1autochess_h07_01.json) | [h07_01](../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act3autochess/level_act3autochess_h07_01.json) | 8 |
| 多人联防 | [escaped_multi](../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act1autochess/level_act1autochess_escaped_multi.json) | [escaped_multi](../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act3autochess/level_act3autochess_escaped_multi.json) | 20 |

### 1.4 玩家归属、敌我阵营与地图层

**客户端静态路径**　[Case 36](36-unit-classification-and-combat-tags.md#L104) 记录 `BObject` 分开保存阵营与玩家侧。[`Ability.get_playerSide`](../evidence/resource-mechanisms-20261114/life/inventory.json#L6505) 也可读取玩家侧。`TargetOptions` 分设 [`m_mapLayer` 和 `m_sourcePlayerSideMask`](../evidence/targeting-pipeline-20261109/qualification.json#L5100)，可见 [`VerifyTargetWithPlayerSide`](../evidence/targeting-pipeline-20261109/qualification.json#L5690) 与 [`_InitSourceMapLayer`](../evidence/targeting-pipeline-20261109/qualification.json#L5818)。[目标资格路径](../evidence/targeting-pipeline-20261109/qualification.json#L26279)存在层比较。[Case 33](33-targeting-and-targetable-pipeline.md#L151) 同时记录地图层豁免与普通 `BattleUtil.VerifyTarget` 未消费玩家侧掩码的路径。

**热更脚本**　[地图区域脚本](../../../assets/arknights-game-data/zh_CN/gamedata/[uc]lua/hotfixes/AutoChessMapAreaManagerHotfixer.lua#L13)将四组干员与装备手牌区分别映射到 A 至 D 层，并在右侧首领区缺少玩家索引时[补用左侧索引](../../../assets/arknights-game-data/zh_CN/gamedata/[uc]lua/hotfixes/AutoChessMapAreaManagerHotfixer.lua#L68)。[作战结束脚本](../../../assets/arknights-game-data/zh_CN/gamedata/[uc]lua/hotfixes/AutoChessGameManagerHotfixer.lua#L60)将当前玩家侧设回 `DEFAULT`，再更新实际玩家的战斗数据。这两处脚本没有给出同层技能的完整选敌规则。

**关卡与社区记录**　规程的 [m01](../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act3autochess/level_act3autochess_m01.json) 为 55 × 36 格，另有独立的小图。[PRTS 作战机制草稿](https://prts.wiki/w/卫戍协议/作战机制/Sandbox#地图)（国服 2.7.91，规程）记载了常规作战按层隔离、操作按分区限制，并以塔露拉 S3 为例说明同分区内的唯一性。该页尚在编辑中，具体检查条件仍需核对客户端消费者。

## 2. 区分例

以下是从资源归属推导的验收场景，尚未实机复现。

| 场景 | 应观察的结果 |
| --- | --- |
| 两名玩家同场，各有一名凛御银灰 | 一方触发本侧排序后，另一方牌序和卡牌费用保持原值 |
| 一方持有可露希尔或忍冬 | 本侧的费用下限或自然回复速率修正不改变另一侧账户 |
| 两侧各有同名卡，甲已用尽部署位，乙还有空位 | 在不同可部署格上，甲的占用不会使乙因部署位不足而失败 |

## 3. 未核实项

- 同层首领战与联防中，普通攻击、占格及范围效果的跨玩家条件尚未逐项闭合。空弦的「兰登战术」、歌蕾蒂娅、浊心斯卡蒂、白面鸮等场上光环需查实际选择器与 Prefab 绑定。仅凭 `ALLY` 或 `playerSideMask` 字段存在，无法判定各自能否作用于队友。
- 尚未核实 `VerifyTargetWithPlayerSide` 全部分支、塔露拉 S3 唯一性检查的实际键、各类盟约与装备的作用域，以及正式服热更覆盖。

## 4. 项目架构关联

以下为设计建议，现行契约见 [Deployment](../../architecture/deployment.md)。

- 当前 Core 的 `BattleState.deployment` 只有一份。建议按归属键分别管理 Deck、DP、Slot 和部署历史，单人战使用一份。历史随部署归属组织属于项目选择，本案没有核实原生历史容器。
- Card 与 Unit 需要能表达独立于阵营的归属，覆盖无 `Deployable` 的召唤物和装置。[Stronghold](../../../packages/stronghold/README.md) 负责关联玩家与战斗内归属，按具体规则决定能否作用于队友。
- 常规回合按独立战场分别建立 `BattleState`，双人首领战与联防需要同场交互时共享战场。当前无需为复现原生拼图布局引入 `MapLayer`。
