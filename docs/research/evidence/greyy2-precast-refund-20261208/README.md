# 承曦格雷伊 S2 前摇无目标返还（2026-12-08）

当前客户端静态 fallback 核查，未执行实机、未确认 XLua。指纹及实际选择范围见本目录的 JSON。

- 技能及 RangedAttack 的 [Prefab 选项](prefab-selection.json) 明确启用无目标返还、手动 Trigger 输入、释放前刷新选择、输入目标保留，禁止无目标释放，且不等待投射物。
- [CastSkill.OnCastFinish](refund.json) #75006 在 `0x1809d2b7d` 查询配置开关、结束原因 TARGET_DEAD=3 和虚槽65。符合条件才读 spCost 并构造强制 SP 修正，不是通用技能中断返还。
- 虚槽所对应的 [CheckAtPreCastPhase](precast.json) #64579 查询 spellCnt=0；只观察未实际施放的前摇。
- [CastSkill.DoCast 续段](docast-tail.json) 先由 Trigger 获取输入再调用 CastToTarget；_alwaysIncludeTarget 保留存活输入，失效时才从当前列表重选。普通弹道失效不走前摇无目标返还。

复查（同版本本地安装）：

```sh
tools=.agents/skills/arkbattle-native-research/scripts
uv run --locked "$tools/native.py" --game "$game" --out /tmp/greyy2-refund.json disasm 75006 75005
uv run --locked "$tools/native.py" --game "$game" --out /tmp/greyy2-precast.json disasm 64579
uv run --locked "$tools/native.py" --game "$game" --out /tmp/greyy2-docast.json disasm-at 0x1809d231b
```
