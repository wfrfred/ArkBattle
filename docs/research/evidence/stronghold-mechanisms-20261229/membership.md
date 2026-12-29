# 卫戍协议的盟约成员、层数与换人

国服 `act3autochess` 的 `V3_1_1`，原表基线 `9a7121024`。这里只复核 Windows x64 客户端已有静态记录。[membership.json](membership.json) 保存 DLL、metadata v29 和提取脚本指纹。与[棋盘批次](../stronghold-board-20261226/selectors.json)的客户端指纹相同，沿用其中的玩家、棋子、`GarrisonBond` 和 `BondAddInfo` 字段。未核实运行时 XLua、服务端裁决或客户端与原表的同步关系。

## 成员与激活

- **82859** 清空 `garrisonBonds` 和 `activeBonds`，遍历 `playerBattleData.playerBondStatus`。空 ID 和重复 ID 分别走报错分支。有效首项按 ID 收录，只有该项的 `isActive` 为真才将 `GetBondInfo` 的结果加入激活列表。这条路径直接读取状态，无法据此推导人数门槛的结算规则。
- **82963** 单独检查某玩家的指定棋子。先匹配玩家、角色类型和 `GetChessNormalId`，再判断 `activeType`。值 1 直接通过，值 0 和 2 都要求 `isInBattle`。不能由此推出值 2 在其他流程的含义，或把此检查当作 82859 的状态来源。
- **82961、81371** 在职业掩码 `0x27f` 检查通过后，优先按实例查盟约。缓存未命中时先取基础列表，再遍历额外列表。按检查后跳过或追加的分支，推断额外项会去重。取不到实例 ID 时按非空棋子 ID 读基础资料。

## 加层与选取

- **99036** 要求有效目标。`_countKey` 为空取默认量，否则读黑板整数并提供默认值。零值退出。`_useTargetBond` 决定取目标的盟约或显式 `_bondIds`。逐项打包 ID、增量和 `_isTemp`，调用 82386 后返回真。实际写入还受[旧批次的 82385、82386、82858](../stronghold-board-20261226/selectors.json)约束，节点返回真不能证明层数已变。
- **82854–82856** 按 ID 查表，未命中返回 0，命中分别读总层、持久层、临时层。**82407** 只遍历激活列表，用总层比较。初值为 −1，更大则清空候选，相等则追加。非空时把候选交给 `get_randomImp` 返回对象的间接调用，仅将一个返回值写回列表。并列时随机择一是据此推断，分布与种子待证。
- **82422** 黑板布尔值为真读临时层，为假读总层。随后依次尝试整数上限、浮点倍率、正整数除数，命中一支即返回。除数分支先整数除法再乘整数系数，无有效参数时保留所读层数。记录未解析键名和浮点乘法后 `0x180945bb0` 的取整方式。

## 展示与动画

**187387** 在配置存在时把 `activeCount` 写入界面 `requireCount`，把 `!noStack` 写入 `hasStack`。**187388** 将运行时 `charCnt` 写入界面 `activeCount`，另行复制激活标志、总层、临时层、持久层。缺少状态时这些值归零。阶段参数来自 `GetBondEffectDescParam`，具体分级算法未核实。

**187322** 仅在状态和配置存在、允许叠层且 `max(0, stackPersistCnt)` 大于上次记录时置播放标志并更新记录。下降不会在此处下调记录。临时层变化本身不触发这个检查器。展示开关和动画条件均不足以证明加层写入限制。

## 换人与死亡占位

**81863** 以 `cardUid` 查询换人信息，命中后进入 **81864**。后者按玩家取手牌和场上列表，取得来源格。它与 **81865** 都按 `selectType` 的值 0 正序、1 逆序遍历手牌。每项先走 81883 验证，再试 81866 换人，任一步失败都继续。成功跳往 `0x180be0a09` 或 `0x180be0345`，两处目标均缺后续记录。不能据此确定屏幕左右顺序或成功后的全部副作用。

**81862、82041** 在预置卡按格查找命中后保留朝向，回收角色并停止协程，用来源数据创建替身，按格登记、设朝向并交给淡出流程。普通离场另见旧批次 81860、82042。替身登记不足以证明逻辑占格持续时间、阻挡能力或盟约计数变化。

## 复核

从仓库根目录执行，`GAME_ROOT` 指向匹配指纹的安装目录。批次清单生成后用下列命令核对入口及类型，再单独读取六个续段。指令按 VA 摘录，箭头只标唯一解析到的方法。下列命令供复查，本次未重新反编译。

```sh
set -e
scripts=.agents/skills/arkbattle-native-research/scripts
batch=docs/research/evidence/stronghold-mechanisms-20261229
out=$(mktemp -d)
uv run --locked "$scripts/replay.py" "$batch" --game "$GAME_ROOT" --out "$out"
for va in 0x182a316d3 0x180be05ae 0x180be075e 0x180be0221 0x180bdf79d 0x180bf6efe
do
  uv run --locked "$scripts/native.py" --game "$GAME_ROOT" --out "$out/$va.json" disasm-at "$va"
done
```
