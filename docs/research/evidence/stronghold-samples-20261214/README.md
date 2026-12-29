# 卫戍协议历史样本与国服名单

2026-12-14 的记录使用 ArkBattle `ac4844671f1790abd9fde91c2688516139657b38`、[Stronghold-Protocol v0.4.1](https://github.com/sganggs/Stronghold-Protocol/tree/3af8a386d5d6c1a2d7c74d7e288ac575b69b7ffa) 和 Node 22.23.4。次日补录命中圆对照。下文战斗、波次和阵容数字均来自历史记录，上游四个测试文件当时 36 项通过。归档时仅复核国服表和四个脚本的语法，未重跑历史模拟。规程 V3_1、默认盟约与国服 V3_1_1 分开取证。

## 名单核对

[历史名单](act3autochess-enemies.md)保留原行、分类和标签，合并了炫目刀技厨师名称后的断行。两次历史代码定位均指向[国服原表 9a7121024](https://github.com/Kengxxiao/ArknightsGameData/tree/9a71210244df6a1db918b9637a43418c4727a5fd/zh_CN/gamedata)。原名单没有独立生成时间或提交指纹。此次在该表复核 ID、来源、分级与编号，未逐项核定显示名。

- `excel/activity_table.json` 的 `activity.AUTOCHESS.act3autochess.V3_1_1` 中，主题池、词条、模式、教学分别引用 178、142、18、42 个 ID。词条按效果 ID 关联 `effectInfoDataDict.effectType`。
- “64 关”按 `levels/activities/act3autochess` 下 63 个 `level_act3autochess_*.json` 和 `level_autochess_enemy_data.json` 统计。全文按文件去重共 92 个 ID，单看 `enemyDbRefs` 只有 85 个，例如大君之赐见后者数据文件的 `valueStr`。引用次数不代表实际出场次数。
- 五处并集 347 个 ID，来源允许重叠。按图鉴 `enemyLevel` 分为 BOSS 40、精英 158、普通 149。各级按 ID 数字段去重得 33、119、103 个家族。战斗库首条等级记录的 `levelType` 仅 `enemy_9011_acrefr` 不同，归为普通，故战斗库为 40、157、150。未验证运行时采用哪一项。

在当前仓库根目录、原表固定于上述版本时执行[核对脚本](check-enemies.py)。

```sh
git -C assets/arknights-game-data rev-parse HEAD
python3 docs/research/evidence/stronghold-samples-20261214/check-enemies.py
```

## 历史录像记录与战斗对照

### 野鬃 S2

[两段官服录像的逐帧测量](https://github.com/sganggs/Stronghold-Protocol/blob/3af8a386d5d6c1a2d7c74d7e288ac575b69b7ffa/docs/history/0.3.2.md#L365)保留了时间、像素距离及误差，原始帧未随仓库发布。敌人身份及重量 1 是原作者的推断。[原测试](https://github.com/sganggs/Stronghold-Protocol/blob/3af8a386d5d6c1a2d7c74d7e288ac575b69b7ffa/test/sim/feedback1d-push.test.js#L71)的正面值仍沿用[近似表](https://github.com/sganggs/Stronghold-Protocol/blob/3af8a386d5d6c1a2d7c74d7e288ac575b69b7ffa/server/sim/constants.js#L134)，与录像有别。

| 样本 | 录像位移，格 | Stronghold 测试期望，格 | ArkBattle 首击滑移，格 |
| --- | --- | --- | --- |
| 正面 | 1.56–1.58 ± 0.05 | 1.7 | +1.565，24 Tick |
| 背面 | 向后 0.09 ± 0.02 | −0.085 | −0.08555，6 Tick |

[复跑](combat.mjs)使用真实野鬃 S2，重量 1 靶使用标准敌人的受力体和摩擦，平地，推力倍率 0.5。取首击生效前至失衡解除的坐标差，排除阻挡就位造成的偏移。背面起点 −0.45 与 −0.49 在出手前都已被阻挡校正到 −0.5，只算一个有效场景。

### 魔王阻挡与灵知索敌

[录像描述与截图旁证](https://github.com/sganggs/Stronghold-Protocol/blob/3af8a386d5d6c1a2d7c74d7e288ac575b69b7ffa/docs/history/0.3.0.md#L2117)和[原测试](https://github.com/sganggs/Stronghold-Protocol/blob/3af8a386d5d6c1a2d7c74d7e288ac575b69b7ffa/test/sim/round40-gnosis-block.test.js#L24)提供了站位。录像来源未独立确认，另外三种站位是对照组。使用原测试的行、列记法，魔王在 (9,4)，灵知在第 10 行，两人均朝右。让重装防御组长实际沿第 9 行行走并被阻挡，随后观察 180 Tick。对照普攻释放次数和伤害有无，未模拟卫戍棋子养成或自动开技能。

| 敌人来向 | 灵知列 | 原测试预期 | 旧半径 0.2 对照 | 12 月 15 日默认半径 0.1 |
| --- | ---: | --- | ---: | ---: |
| 右 | 5 | 命中 | 4 | 4 |
| 右 | 7 | 未命中 | 0 | 0 |
| 左，蓝门侧 | 5 | 未命中 | **4** | **0** |
| 左，蓝门侧 | 4 | 命中 | 4 | 4 |

沿用对方测试的重甲靶主要属性时，第三行敌人中心 x=3.305，射程左沿 x=3.5。0.2 的圆伸进射程 0.005 格，0.1 的圆仍在外面。六秒伤害从 2675 变为 0。撤掉全部敌人属性覆写后，等级 0 重装防御组长停在 x≈3.30313，仍是 4 次与 0 次。

2026-12-15 的[原始输出](hitbox-combat.txt)记录了旧半径 3/4、当时默认半径 4/4。该次记录未单列提交号。可用 ArkBattle `58695776b620a851fb17a8021330a320988969e1` 的命中圆配置复查。

## 规程死亡派生与调度

[复跑](replacements.mjs)读取 [V3_1 原测试的 12 行父子表](https://github.com/sganggs/Stronghold-Protocol/blob/3af8a386d5d6c1a2d7c74d7e288ac575b69b7ffa/test/sim/regulation-death-spawns.test.js#L9)，每次用真实单波调度安排一个敌人，死亡前施加沉默，并从同一局面另跑 EXIT 分支。12 项均按预期生成一只对应子体，10 项延迟一秒，2 项同步生成，出口移除均无子体。未比较悬赏、玩家归属、双倍生命继承等模式规则。

**延迟的 10 项均出现终局空窗。** 父体在 Tick 1 死亡，返回状态 Tick 2–31 的 `schedule.isCompleted` 均为真。处理 Tick 31 后，状态 Tick 32 已有子体，查询回到假。子体死亡后恢复为真。同步的 2 项无空窗。

[Stronghold 的断言](https://github.com/sganggs/Stronghold-Protocol/blob/3af8a386d5d6c1a2d7c74d7e288ac575b69b7ffa/test/sim/regulation-death-spawns.test.js#L39)要求等待期间战斗不能结束。当时 ArkBattle 的 `isCompleted` 只报告调度完成。等待期间能否换波、官服如何裁定胜负仍待证。

## 波次联跑

[复跑](waves.mjs)用 Stronghold 默认赛季「盟约」的 [buildNormalWave](https://github.com/sganggs/Stronghold-Protocol/blob/3af8a386d5d6c1a2d7c74d7e288ac575b69b7ffa/server/match/waves.js#L368) 选择敌人与数量、确定间隔。用 ArkBattle 的本地 act1autochess 关卡模板复用原出怪点和路线，装配等级 0 的敌人，运行到最后一个计划出生 Tick。每次比对编译结果与[外部样本](https://github.com/sganggs/Stronghold-Protocol/blob/3af8a386d5d6c1a2d7c74d7e288ac575b69b7ffa/test/fixtures/official-waves.json)的敌人、数量、上下门，并用入场通知核对实际出生 Tick、ID、移动模式与路线起点行。

- 429 组、13 个模板、117 个敌人 ID，9,145 个排定单位全部入场。截图对应的[首轮三组](https://github.com/sganggs/Stronghold-Protocol/blob/3af8a386d5d6c1a2d7c74d7e288ac575b69b7ffa/test/match/waves-official.test.js#L31)均有 2 只源石虫，另分别有 4 只猎狗pro、5 只灼热源石虫、3 只萨卡兹刀兵。
- 429 组来自客户端算法研究脚本，不能当作 429 场实战录像。未独立验证选怪算法，未接入属性倍率、羁绊、模式胜负或 Boss。
- 已由上游选定的行动按确定性出怪处理。236 组涉及无随机组但带权重的行动，共 416 处。转换时将这些已选行动的权重归零，原始数据与调度器未变。结果不能用来证明原始权重语义已获支持。

## 批量复用试验

[roster.mjs](roster.mjs) 从 [scenariosOf](https://github.com/sganggs/Stronghold-Protocol/blob/3af8a386d5d6c1a2d7c74d7e288ac575b69b7ffa/tools/golden.mjs#L1063) 取得输入，沿用 [getChess](https://github.com/sganggs/Stronghold-Protocol/blob/3af8a386d5d6c1a2d7c74d7e288ac575b69b7ffa/server/sim/simdata.js#L629) 解析版本、技能和模组。按 `charId` 对应本地实现。棋子编号跨版本会变，例如忍冬的普通形态从盟约 `chess_char_3_18_a` 变为规程 `chess_char_3_13_a`。
| 版本 | roster 场景 | 干员配置 | 能单独入场并推进 1 Tick | 常规波次敌人可解析 ID | 额外插入敌人可解析 ID |
| --- | ---: | ---: | ---: | ---: | ---: |
| 规程 V3_1 | 62 | 726 | 714 | 87/87 | 256/319 |
| 盟约（默认） | 49 | 577 | 365 | 65/65 | 184/231 |

- 按记录读取精英阶段、等级、潜能、技能、技能等级与模组，信赖统一取 100。检查技能 ID 相同和单独入场后存活。未计算模式练度、装备、羁绊，未核对面板或完整棋盘。按旧版 ArkBattle `parameters.ts` 导出的 `operatorId` 查找实现。规程 141 个角色 ID 中未匹配矩、乌有、医疗阿米娅，共 12 条配置，另有 94 个非干员棋子位置未参与统计。盟约有一条泥岩 Y 配置被明确拒绝，未回退为无模组。
- 敌人只检查等级 0 解析。按有无 `actionIndex` 分开统计[回合出怪与额外插入的压力样本](https://github.com/sganggs/Stronghold-Protocol/blob/3af8a386d5d6c1a2d7c74d7e288ac575b69b7ffa/tools/golden.mjs#L485)。两列 ID 存在交集。额外样本可能涉及特殊单位或须由父体创建的子体。加 `--details` 可查解析失败的具体原因。
- 盟约另按[忍冬首击](https://github.com/sganggs/Stronghold-Protocol/blob/3af8a386d5d6c1a2d7c74d7e288ac575b69b7ffa/test/content/vulpis-first-hit.test.js#L20)的 4 个配置 × 3 个技能，实际验证首轮普攻同 Tick 各一笔物理和法术伤害、附伤倍率、总扣血，12/12。未对照标签、技能首击、完整窗口。
- 规程另有 52 组羁绊、34 组特殊战场、12 组补位、82 组自选，合计含 roster 共 242 个战斗场景。14 个 matches 是整局脚本。只枚举这些输入，未运行这些整场战斗。

## 历史复跑入口

**四个 mjs 依赖拆分工作区前的源码、测试助手和 dist。请勿在当前版本直接执行。** 归档副本将外部依赖改到历史树内的 `vendor/stronghold`。以下命令从当前仓库根目录开始，使用临时目录。需已备齐两个仓库的固定 Git 对象、原表及构建依赖。将 `STRONGHOLD_SOURCE` 指向拥有 v0.4.1 对象的本地 Git 仓库。当前供应版本不能代替旧提交。

```sh
set -eu
batch=docs/research/evidence/stronghold-samples-20261214
work=$(mktemp -d)
mkdir -p "$work/research/samples" "$work/vendor/stronghold" "$work/assets/arknights-game-data"
cp "$batch"/*.mjs "$work/research/samples/"
git archive 58695776b620a851fb17a8021330a320988969e1 | tar -x -C "$work"
git -C assets/arknights-game-data archive 9a71210244df6a1db918b9637a43418c4727a5fd | tar -x -C "$work/assets/arknights-game-data"
git -C "${STRONGHOLD_SOURCE:?}" archive 3af8a386d5d6c1a2d7c74d7e288ac575b69b7ffa | tar -x -C "$work/vendor/stronghold"
cd "$work"
npm ci
npm run build
node research/samples/combat.mjs
node research/samples/replacements.mjs
node research/samples/waves.mjs --all
node research/samples/roster.mjs --version act3autochess@V3_1
node research/samples/roster.mjs
(
    cd vendor/stronghold
    node --experimental-test-isolation=none --test --test-reporter=spec \
        test/sim/feedback1d-push.test.js test/sim/round40-gnosis-block.test.js \
        test/sim/regulation-death-spawns.test.js test/match/waves-official.test.js
)
```

复查 12 月 14 日基线时将第一条 `git archive` 的提交换为文首版本并跳过 `combat.mjs`，其默认半径断言依赖次日配置。省略 `--all` 仍编译全部波次，仅逐 Tick 跑三组截图样本。两季阵容分别启动进程，附加 `--details` 查看敌人解析失败原因。
