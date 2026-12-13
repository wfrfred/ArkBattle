# 手动投放的输入与重叠分支

2026-12-13。从已有 Windows x64 静态记录选取[普通命令与风雪之眼](../../cases/24-deployment-cost-and-supply.md#2026-12-13-手动投放与当前格)、[流形复制窗口](../../cases/55-tactician-support-and-copy.md#32-复制窗口与手动落点)的分支。[选段](selection.json)保留三组记录共用的 DLL、metadata v29 指纹及原 probe 工具身份。[清单](archive.json)登记复查入口。未运行游戏，未核实 XLua 替换、特殊模式或回放。

- **命令与方向。** #106995 取 Card UID 后调 #66156。两个队列结构用未装箱偏移，对照[队列执行](../deck-selection-20261213/native-sideeffects.json#L3065)的 +0x08、+0x18、+0x20、+0x28。通用条目有 extraInfo，本分支未将它传给 _SpawnInternal。[Card 的调用点](../deck-selection-20261213/native-sideeffects.json#L3448)进入 #80456。循环从 0 开始，调带 direction 的 #80449，成功跳到 0x180b5b984，失败递增至 4 截止。不能据此推定无方向操作的编码。
- **流形。** 对照[开始、结束及重叠事件](../tactician-support-and-copy-20261211/tables.json#L13)读 callSites 两组选点。前组见 Deck.get_cards 与创建 CardBuff，后组见职业检查与 AddOverlapSourceId。只据调用点判断可执行的操作，不推定每张牌实际入选。#80489 的 spawnManually 为真时走 0x180b63017，当前角色为空或 ContainsBuff 为假均到 0x180b6304e。此检查单独不能确定窗口附加的全部参数。
- **风雪之眼。** [旧选段](../counsellor-audit-20261211/overlap.json#L1605)中 #67282 调 #67384。按[同版虚表](../deck-selection-20261213/sideeffects.md)起点 0x140、步长 0x10，+0x300 对应 TokenCard 槽 28，+0x1050 对应 Token 槽 241。#67613 调 #66180，后者手动分支调 #79737。结合[取格与施加](../counsellor-audit-20261211/overlap.json#L1021)读回调。tracker +0x14 的重叠详情与回调返回真后写入的 +0x10 成功位分开。成功回收并返回空，回调为假则跳到 0x18065972b，后续仍有条件检查。

## 复查

从仓库根目录用装有 Capstone 5.0.7 的 Python，令 game 指向同指纹安装目录。先核对方法入口、签名、槽位及字段，再对照非连续选段。以下地址依次为方向循环、两个卡牌操作片段、SpawnPrefab、CreateToken 和 Token 回调。按 PE 分段分别读取，选段中直接调用的尾注为目标身份。

```sh
skill=.agents/skills/arkbattle-native-research/scripts
batch=docs/research/evidence/card-deployment-20261213
work=.cache/gap36-implementation/evidence
python3 "$skill/replay.py" "$batch" --game "$game" --out "$work/replay" || exit 1
for va in 0x180b5b841 0x180b5b8b5 0x180b5b984 0x18111b196 0x181276f27 \
          0x1807007c3 0x180659613 0x1806596aa 0x1806596e6 0x18065972a \
          0x180659741 0x180b30d09 0x180b30fa4
do
    python3 "$skill/native.py" --game "$game" --out "$work/$va.json" disasm-at "$va" --max-bytes 0x1c0
done
```
