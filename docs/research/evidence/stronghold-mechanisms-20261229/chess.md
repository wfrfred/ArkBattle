# 规程序列Ⅰ的棋子形态、指令与交接证据

补充[案例 117](../../cases/117-stronghold-preparation-and-battle.md)第 2、4、5、7 节。国服 2.8.01，取[活动表](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L415387)的 `activity.AUTOCHESS.act3autochess.V3_1_1`，下文 T 后数字均为该表行号。T549753–549790 的版本为 EXPAND、`act3autochess_hotfix1`，时间戳 1796166000–4092580799，紧接 BASIC 版 V3_1。终极模拟 AC-MP-4 的模式时间 1794124800 早于版本起点。T415655–415712、417116–417145 同列单排与组队，不能按模式时间回选旧表。

社区材料沿用已有 [PRTS 帮助](https://prts.wiki/w/卫戍协议/帮助)、[规程模拟配置](https://prts.wiki/w/卫戍协议·规程)及[更新记录](https://prts.wiki/w/卫戍协议·规程/更新记录)的 11 月 8 日初始化和 12 月 2 日调整，排除 12 月 23 日调整。未留页面修订号。下文把跨版帮助、模拟器、客户端静态字段与原表分列，未实测服务器。

## 原表复查

从仓库根目录执行。直接读取固定提交，保留隐藏项，按商品字段配对。最后两组输出分别核查装备初始条目和策略的全部解锁阶段。

```sh
python3 - <<'PY'
import json, subprocess
from collections import Counter
rev = '9a71210244df6a1db918b9637a43418c4727a5fd'
def table(name):
    obj = f'{rev}:zh_CN/gamedata/excel/{name}_table.json'
    return json.loads(subprocess.check_output(['git','-C','assets/arknights-game-data','show',obj]))
v = table('activity')['activity']['AUTOCHESS']['act3autochess']['V3_1_1']
u = table('uniequip')['equipDict']
c, lookup = v['charChessDataDict'], v['chessNormalIdLookupDict']
shops = list(v['charShopChessDatas'].values())
pairs = [(c[x['chessId']], c[x['goldenChessId']]) for x in shops]
assert len(c) == 2*len(pairs) and set(c) == {t['chessId'] for p in pairs for t in p}
for a,b in pairs:
    assert not a['isGolden'] and b['isGolden'] and a['upgradeChessId'] == b['chessId']
    assert lookup[a['chessId']] == lookup[b['chessId']] == a['chessId']
print(len(c), Counter(x['chessType'] for x in shops), Counter(a['upgradeNum'] for a,b in pairs))
print(Counter(x['chessLevel'] for x in shops if not x['isHidden']))
print([(x['chessId'],x['charId']) for x in shops if x['isHidden']])
for k in ('status','bondIds','garrisonIds','equipSlotNum'):
    print(k, sum(a[k]!=b[k] for a,b in pairs))
print(Counter(t['equipSlotNum'] for t in c.values()), sum(len(t['garrisonIds'] or [])>1 for t in c.values()))
print([(a['chessId'],a['equipSlotNum'],b['equipSlotNum']) for a,b in pairs if a['equipSlotNum']!=2])
mods = Counter()
for x,p in zip(shops,pairs):
    if x['chessType']=='DIY':
        continue
    for t in p:
        s, m = t['status'], x['defaultUniEquipId']
        n = s['equipLevel'] if m else 0
        gate = (u[m]['unlockFavors'] or {}).get(str(n)) if n else None
        mods[n,s['favorPoint'],gate] += 1
        if n==3:
            print(t['chessId'],x['tmplId'] or x['charId'],x['defaultSkillIndex'],m,gate)
print(mods)
items = v['trapShopChessDatas'].values()
traps = v['trapChessDataDict']
print(Counter(traps[i['itemId']]['upgradeNum'] for i in items))
for level in range(1,7):
    prices = [traps[i['itemId']]['purchasePrice'] for i in items if i['itemLevel']==level]
    print(level,len(prices),sorted(set(prices)))
bands, skills = v['bandDataListDict'].values(), v['skillInfoDataDict']
print(Counter(x['bandType'] for x in bands),sum('mode_multi_abyss' in x['inactiveModeIdList'] for x in bands))
todo, seen = [x['effectId'] for x in bands], set()
while todo:
    key = todo.pop()
    if key and key not in seen:
        seen.add(key)
        todo.append(skills[key]['unlockEffectId'])
assert seen == set(skills)
print(len(seen),Counter((x['skillType'],x['skillAvailType']) for x in skills.values()))
PY
```

### 商品、形态和选配

- T417182、455667–465671 共 156 对，PRESET 77、NORMAL 67、DIY 12。普通与精锐都能归回普通键，晋升目标全部相符，155 对需三份，二阶 18 需两份。逐对比较 `status` 全异，`bondIds` 全同，`garrisonIds` 有 144 对不同，按单形态计 43 条多特质。310 条两槽。唯一 4→6 槽的五阶 22（`char_618_acrbot`）和三阶 22（`char_616_pithst`）均隐藏。隐藏不能推出其他来源也不可获得。
- 一至六阶非隐藏条目依次 20、24、26、27、31、26。五、六阶各含六个自编占位，实选各限两个（T417612–417684、418864）。普通模板也能精二。默认选配按 `tmplId` 优先于 `charId`，技能取 `defaultSkillIndex`，另列替补角色、模板、技能、模组与潜能。缺员选择的同阶和去重检查见[商店脚本](../../../../assets/arknights-game-data/zh_CN/gamedata/%5Buc%5Dlua/hotfixes/AutoChessShopHotfixer.lua#L3)。实际选配不能由默认值推定。
- 排除自编后两次历史对照的 288 条模板、角色、配置与顺序一致。原表重算均为零信赖，149 条无有效默认模组，121 条一级（其中两条无信赖门槛记录），18 条三级。查[模组解锁表](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/uniequip_table.json#L41092)，三级中六阶 15 精锐的 `uniequip_002_mcnist` 需 0 点，其余 17 条需 10070 点。这解释了案例 117 §7.4 的 17 条差额。历史试验固定潜能 1，三阶 22 两形态的解析失败只反映当时项目覆盖。
- T465672–469043 按 `itemId` 联初始装备，46 条两件进阶，24 条升级数为零。各阶数量 7、10、16、14、12、11，买价集合依次为 {1}、{1,2,3}、{1,2,3}、{1,2,4}、{2,3,4,5}、{3,4,6}。另查 T466409 的 `canFuse / fuseWith / fuseResult`，六阶 01 与五阶 05 融为六阶 12。获得另一半即融合来自案例 117 引述的试玩记录。商品数不能换算抽率，库存争议见[案例 118](../../cases/118-stronghold-pool-and-shop.md)。

## 售价、授层和装备期限

以下普通／精锐按此顺序并列。由商品的两个模板键查 `charChessDataDict.garrisonIds`，再查 `garrisonDataDict` 的事件、效果和黑板。

| 原表位置 | 可复核条件与边界 |
| --- | --- |
| T429172–429265、456243–456312 | 铸铁 250 固定售价 2／4。宴 251 在休整末涨 1／2，封顶 3／6。三阶 04 的 27 同样涨 1／2，封顶 4／8。后两组有 `character_target_inboard` 条件，黑板 max 分别为 2／5、3／7，与文案总售价相差基础价 1。另有特质按自身和身前干员各自售价给其激活盟约授层。同一休整末先涨价还是先读价未知。 |
| T457330、458050、460251、443245 | 自身及身前一格符合谢拉格、灵巧条件的干员有每战上限 +75% 的条目。倒地召最右符合卡西米尔、突袭条件的候补，双方各加 6，每人每回合至多 12。六阶 14 获得时可给未激活项加 8，部署时只给激活项加 8，每战最多 24。正直教官零费每轮一次，增加下战上限，增量为轮数。百分比与固定增额先后、取整、余量不足、外授特质及同名副本共享均待证。 |
| T455980、456004、419722、419982 | 进入休整才把乌萨斯临时层转固定 2／4。东之极道卖人给全部激活项加等阶数。崇高牺牲只在阿戈尔倒地时给已激活的阿戈尔加等阶数。多个转层来源的次序未知。 |
| T436801–436897、435829 | M3 茧甲每战复活 1／2 次，双件是否独立未知。变形同构体的额外盟约看另一件装备。博士投影初始版下轮开始销毁并晋升携带者，进阶版穿戴即结算。电气化选商店装备销毁，排除穿戴即毁类，下战开场才按场上空槽暂授至战末。 |
| T419442、436945、436969、437041、459919 | 协力共进第 8、10、12、14 轮进休整发信标。装备说明排除自编，销毁携带者和信标，同阶二选一免费。同盟模拟有队友时下次休整传原干员给对应盟约人数最多的队友，同数随机。两种玩偶穿戴即毁，精打细算以后每轮 +1，见钱眼开仅下轮 +2。另有售出后下轮 +1 的特质。销毁、替身娃娃的交换（T441485）是否触发售出不能由离场推定。 |

## 策略与指令

T549800 起给名称和解锁说明。T419174–420143 的 44 个通用和 17 个盟约相关策略都未排除本模式，初始生命取值为 18、20 至 30、40，阿米娅 25、歌利亚 40。入局选择可跳过一次（T555353–555365），好多委托每次进入休整二选一换指令（T419644）。实际候选和抽法未知。

T440480–441746 沿解锁链共 73 条，含 32 被动、5 个 NONE 和 36 主动。主动目标分为无目标、商店栏位、地格和棋子。对照[玩家指令状态](../stronghold-board-20261226/selectors.json#L117)的费用、已用和限定次数、可用轮、解锁进度，初费不一定等于当前费用。

| 主动配置 | 文案与阶段限制 |
| --- | --- |
| ROUND_RESET 27 条 | 溃心领域逐级每轮 1 到 4 次。流动乐章每轮一次，初费 1，每用永久涨 1。御守之力重触发获得，强制休整仅本轮末额外触发一次（T419562、419576、420100）。 |
| ALL_LIMIT 3 条 | 幻画为真、至纯凝结、专享情报各全局一次，费用 0、0、3。复制明确保留精锐和装备，售价、标记与已用量未知。直接晋升的奖励与材料触发次数也未知。 |
| COOLDOWN 3 条 | 条文修正给目标所属激活项各加 9，和宝藏探机均冷却 3 轮。私募基金随机获 1 至 6 资金，冷却轮数同所得。 |
| DEFAULT 3 条 | 打包速递、骑士团长初费 9、6，每轮休整末分别减 1、2。无惧风雪初费 5，每买乌萨斯减 1。三者用后重置可再用（T419802、420000、420116）。 |

**时点冲突**　重点监护文案为战斗开始时，场上每个等阶随机一名己方干员给所属激活项加 1，中心 3、5 级各再加 1（T419368）。`aceffect_band_31` 至 `33` 的键却为 `prep_finish_char_bond_add_layer`（T442480–442560）。与休整末其他特质、开战晋升的相对先后未证。

**标记与期限**　药枚、消解、意志、聚焦可查 T442563、442575、443316、443404、443416 的实例标记。全场聚焦沿 T441551、443414、443714 查 `eff_band14`、`auto_chess_battle_chess_upgrade` 和 `skill_target_chess=1`，仅下战开始至战末精锐。未证改写持有模板。药枚护盾最多一层，食腐之蝶使幸存单位每次加 20% 攻击、封顶 200%，倒地或战末停止（T419382、419222）。这些上限不能合并解释为个人永久层。

## 协议与战斗数据的对应范围

沿用[客户端指纹](../stronghold-board-20261226/selectors.json#L3)和[原批次复核说明](../stronghold-board-20261226/README.md)。以下是同指纹既有元数据摘录。复核时按完整类型名查 `native.py` 的 `type` 输出，取非静态字段的字节偏移，方法按索引和参数类型定位。表中 S 代表 `Torappu.UI.AutoChess.Server.`，B 代表 `Torappu.Battle.AutoChess.`，偏移为十六进制。

| 类型 | 字段摘录 |
| --- | --- |
| S AutoChessBattleCharChess | 10 instId、18 equipInstIds、20 chessIdentifier、24 bondMaxAdd、28 soldPrice |
| S AutoChessBattleEquipOrTrapChess | 10 instId、14 chessIdentifier |
| S AutoChessBattleChessPosUnitInfo | 10 instId、14 position、18 chessType、1c direction |
| S AutoChessEffectStatus | 10 progressStatuses |
| S AutoChessEffectProgressStatus | 10 instId、14 instType、18 tag、20 values |
| B BattleSpecialEffect | 10 effectId、18 effectParam |
| S AutoChessBattleCharBattleStatus | 10 instId、14 hpRatio、18 spRatio、1c respawnRatio |

- [持有与位置](../stronghold-board-20261226/selectors.json#L191)可对照协议的整数模板标识和装备实例列表。战斗 ChessInst 另有 playerIndex、side、cardUid 和角色引用。[换装](../stronghold-board-20261226/selectors.json#L349)指定被替换实例。未证实例号跨玩家唯一，晋升沿用哪枚材料、两份在场时选格、朝向及所属召唤物如何继承也未定。
- B DataConverter.Refresh 的 81691 重载参数为 S AutoChessEffectProgressStatus 和 B BattleEffectStatus，返回 void。后者有 [targetInstId、effectStatusType、effectTag、values](../stronghold-board-20261226/selectors.json#L130)。[玩家字段](../stronghold-board-20261226/selectors.json#L44)分列 effectStatus 和 specialEffects。签名不能证明逐字段映射、数值含义或每枚棋子内置效果列表。T423060–423085 的身前受授者开技能每次加 1、每回合至多 7，尚不知 garrison_143_a 存入哪一项。[授层提交](../stronghold-board-20261226/selectors.json#L1327)能查来源，玩家余额与 bondMaxAdd 都不能直接当作个人已用次数。
- [联防应用](../stronghold-board-20261226/selectors.json#L1432)含手牌分支。生命比例不大于零时按再部署比例恢复，冷却总长改变后未必保持秒数。同主召唤物[可共号共卡](../stronghold-board-20261226/selectors.json#L745)，状态缺格号，帮助所称只续技力尚不能细化到每只。未证附加标记或临时精锐随这些比例进入联防或下一轮。

## 热更条件与第三方分歧

脚本以同一数据提交的 [HotfixBase.lua](../../../../assets/arknights-game-data/zh_CN/gamedata/%5Buc%5Dlua/base/hotfix/HotfixBase.lua#L10) 和 [hotfixes 目录](../../../../assets/arknights-game-data/zh_CN/gamedata/%5Buc%5Dlua/hotfixes) 为准。下列文件省略 AutoChess 前缀和 Hotfixer.lua 后缀。Init 调 OnInit，Fix 与 Fix_ex 分别经 xlua.hotfix 与 util.hotfix_ex。以下均以挂载成功为条件，版本名不能证明实局加载。

- GameManager 74–88、230–232 在加载重置后等一次固定更新，非训练首领战先启动步进，再进 DoBattlePreSpawn。196–209 更新后仅仍为首领战才保留步进。40–68、150–160 把结束业务移至结束协程，结束单位、通知数据中心和桥、清 Dummy、重置调度、锁休整费用增长、恢复默认侧，再按 realPlayerIndex 更新。不能据此确定选格或角色复用。
- MapAreaManager 13–85 在战斗态将四组手牌格分到 A–D 层并更新有效格。右区缺键且左区有键才从 LEFT_1 补 RIGHT_1 玩家索引。AutoChessHotfixer.lua 23–36、53–63 把联防及首领战 MID 层 HUD 盟约索引设为 −1。两者均不足以证明换主、坐标移动或合并层数。GarrisonManager 14–33 在结束子态跳过刷新，取自身和身后盟约前检查目标和格上棋子。加急调派（T419208）的部署后冷却减半是否包含自动首部署仍未知。
- MainGameInHelpBattle 12–54 对非空棋子沿用原方法。仅空参数、非训练、管理器与联防数据齐备时快照当前棋子并按实例查状态，命中交回原方法，缺失且有效才结束角色。此遍历不会为仅在状态表的记录造棋。DataBridgeMultiPlayer 27–34 在请求结束前可补空联防数据，无法推出批量应用必用空表。

第三方对照固定为 [Stronghold 0.4.2](../../../../packages/web/vendor/stronghold) 提交 `41776f6cc7b644a809ea5133502fdd92b9baf5cc`。可在该目录用 `git show 41776f6cc7b644a809ea5133502fdd92b9baf5cc:server/sim/battle/lifecycle.js | nl -ba` 逐项换路径复读。以下 M、F、D 分别代指 server/match、server/sim、docs，代码省略 .js。仅作实现及其引述记录的对照。

| 观察点 | 来源、差异及未决范围 |
| --- | --- |
| 所有权与锁阵 | M/player/pieces 86–117、315–319 按 uid 区分同款，ownerUid 认主。M/match/prep 200–221、combat 53 先处理临时区到期与休整末再导出。M/player/round 158–221 用 standIn 换出战定义并保留身份，D/DATA.md 197 对应替补字段。F/units 34–54 分开库存 uid、战斗 id、定义、初始格、当前格和倒地点。旧临时区提示 T555375 不能给规程的干员十格和装备五格再加五格。满区即时合成、被动补入与回收次序未证。 |
| 首部署 | 帮助底稿曾按先行后列理解。[客户端 82803](../stronghold-board-20261226/selectors.json#L786) 支持普通场先列后行。F/battle/lifecycle 12–45、deploy 25–86 和 D/history/0.1.3.md 251–253 也支持列序，援军可能随主人提前入场。跨玩家交错仍属假设。D/PLAYING.md 33 称首部署扣费，与其代码、D/research/01-core-rules.md 854 勘误及[客户端免费参数](../stronghold-board-20261226/selectors.json#L901)冲突。 |
| 占格与回补 | F/battle/tiles 68–152、203–206 和 deploy 150–168、262–280 分开活体、预留格和倒地阻挡。倒在他人初始格时尝试回家，失败留原地。冷却、费用和格位允许才扣费回补。D/history/0.1.1.md 289–294 有反馈，D/SIM.md 108–118 的只试一次仍是假设。战术点手摆见 M/player/placement 113–158。F/content/tokens 1726–1748 优先援军或可用旧点，再按路径、距离和朝向选格，排序仅属模拟器。 |
| 右侧候补 | M/player/round 218–220、245–277 区分 bench 和 handPieces。F/content/garrisons/regulation 304–345 与 F/content/bonds/regulation 307–337 从右找合格者，按 uid 防重复或按槽记用。替补落倒地点，未扣整备手牌。RIGHT、ORIGINAL 只支持方向和落点，最右不合法时如何跳过、跨场是否消耗仍待实测。 |
| 联防与下轮 | F/battle/lifecycle 46–70、245–255，M/match/combat 163–197，M/unite 49–62、120–153 按整备盘重建，双人首位右移八列。模拟器按 uid 接血比与总技力，不续技能，倒地者先部署再强退重算冷却，与原生比例路径有别。离场召唤物全新入场属假设（D/SIM.md 183–192）。M/match/settle 22–83、128 和 M/player/round 16–37、103–109 结算漏敌、待发资金和层数，下轮补召唤物并重验棋盘。不能据此证明线上整盘回写或跨轮保留联防状态。 |
