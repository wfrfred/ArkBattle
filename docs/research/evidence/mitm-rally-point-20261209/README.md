# 渡桥：RallyPoint 手撤与 S2 一次附着（2026-12-09）

仅核对当前配置与静态 native fallback。原表镜像 `9a71210244df6a1db918b9637a43418c4727a5fd`；DLL SHA256 `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`，metadata `b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`。未执行实机或确认 XLua 热修；镜像版本与实际资源分别记录，不假定同次发布。

## 结论与边界

- **N** `RallyPoint.get_withdrawable` #79580 0x180b2ce11–0x180b2ce2a 先调用一般 Trap 门禁，再否定 `get_inRallyPointMode`。#79571 0x180b2cc0b 比较 category==2，#79572 比较 category==1。合法手撤进入 `RallyPoint.Withdraw` #79582，检查未结束及一般门禁，再对 Default category 进入同 self 设零分支（0x180b2c751–0x180b2c788），不是直接完整离场。
- **D** 实际 `token_10037_mitm_trshrb` 根 PathID -3708278567375571001 的 modes 顺序为 Reborn、Default、Trash、Skill。Default/Skill 装配 `trshrb_t_1[dead_listener]`（PathID 4293424867884693447 / -6538943195421116473）；归零前事件置点态 category、请求 SpawnTrash、切 mode0。共同被动 2938573314282715079 的不死等标记重新有效；残骸生成 Buff 的 priority_flag=2 覆盖共同状态，不具活车的归零前 listener。
- **N/I** 结合 [Case 11](../../cases/11-damage-apply-and-hp-application.md#rallypoint-不是-unit-完整死亡) 已核普通 HP setter 在归零前事件之后才读取不死资格，支持活车/防御车合法手撤转同实例点态而非退场、释放格子或回收卡；点态不能手撤，残骸正常终结。不是对所有 Trap 或撤退程序的泛化。恢复路径由实际 mode0 passive 5746231821315897287、Talent 2293211798185146311、能力 4285070726392215495 绑定；`RallyPointReborn.Execute` #103556 → `RecoverHpLikeReborn` #79581（后继 0x180b2c290–0x180b2c2e8 同 self 读 maxHp、虚 HP setter、跳 Character.OnRallyPointLikeReborn）后切 mode1，不重新部署。恢复 interval 20/17/15s；辅助能力 preDelay=1s 是否额外计入总等待 **U**。
- **D/N** S2 ActiveBuffAbility 3874914894432222394 实际安装 `mitm_s_2[token_switch_mode]`，只在 START 执行 CreateBuffToToken；#99598 0x1810fb0b1 调 #78207（validator=null），普通枚举主体 0x180aba0da–0x180aba157 检查 token、非预置、所属 cardUid 等资格，无 mode/category 门禁；0x1810fb1fe AddBuff，0x1810fb23f AddDerivedBuffSafe。child `mitm_s_2[to_token]` 派生、随 parent 结束、无限时长，START 只允许 mode1 执行切 mode3 和阻挡/防御子 Buff，失败分支无 FinishBuff；FINISH 明确排除 mode0 / mode2。已部署点态与开场未部署不是同一种枚举结果。
- **I/U** `Character.OnRallyPointLikeReborn` #78327 普通后继主体 0x180abed63–0x180abee13 关系通知、重新启用主碰撞体、SpawnDeckBuffs，未见直接通用 Buff 清理。若点态开场已安装上述 child，且该 child 存续到正常结束、届时恢复了 mode1，则尾回调仍尝试 Withdraw；恢复不会重施防御增益。尚未穷尽特殊 AddBuff admission、mode 切换及其他清理路径，不能宣称全部实机生命周期闭合，尤其不能据此确定活车开场后再假死时 child 一定存续。根 `_retainedBuffsWhenDead` 列表保留于配置，不据此推定同实例恢复必清或必留 Buff。

## 复查

[configuration.json](configuration.json) 为已取得定向配置的选择摘录，保留实际 Bundle 文件与 SHA256、SerializedFile、对象 PathID、层级和脚本 PPtr；仅取相关根字段、mode、共同被动、归零监听、残骸出生、刷新和 S2 token_switch_mode 链，不保存渲染资源、全量角色配置、其他技能或模组。原表模板按精确 key 取值，token 表仅 talents/phases。缓存投影脚本及结果指纹、原表文件指纹同列。

[native-selection.json](native-selection.json) 保留原指令与所选 PE 连续段（不等于穷尽调用图），相关调用标注、来源记录名及原始客户端/工具指纹；仅选 withdrawal/category、恢复、token 枚举及 child 安装相关函数/尾段，省略非相关 spawn 路径和无关模块登记；所选指令未另删调用标注。按下面命令从工作区根、同版安装目录复跑（game 为本机客户端目录）。若 uv 的旧 Python venv 不可用，本轮使用缓存 Capstone 5.0.7：`PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python` 替代 `uv run --locked`。

```sh
tools=.agents/skills/arkbattle-native-research/scripts
uv run --locked "$tools/native.py" --game "$game" --out /tmp/mitm-rally.json disasm 79571 79572 79580 79581 79582 103556 99598 78207 78327
uv run --locked "$tools/native.py" --game "$game" --out /tmp/mitm-reborn-tail.json disasm-at 0x180b2c290
uv run --locked "$tools/native.py" --game "$game" --out /tmp/mitm-token-fetch-tail.json disasm-at 0x180ab9fe2
uv run --locked "$tools/native.py" --game "$game" --out /tmp/mitm-refresh-notify-tail.json disasm-at 0x180abed63
```

配置原始投影由 `.cache/native-research/2d-mitm-token.py`、`.cache/native-research/2d-mitm-prefabs.py` 根据 Bundle 层级查询重跑；从工作区根使用 Python 执行（需要同版资源和既有 unity_assets/提取辅助模块）。以上仅归档已调查的路径，剩余具体战术配置、独立残骸生成、产费相位等不另归档为通用原生机制。
