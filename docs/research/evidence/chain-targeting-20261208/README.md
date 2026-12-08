# 链式选择与结算（2026-12-08）

本机静态分支与当次配置联合证据；未执行战斗或核实 XLua 替换。版本指纹、实际配置身份及少量必要指令见 [selected.json](selected.json)。

- **到达位置重选**：`ChainLightningHitBehaviour.DoSelectTargetToHit` #89035 中实际 `selectTargetOnce=0` 路径先调用 `SelectorHitBehaviour._FindTargets_DISPOSE`，后调用 `_HitTargets`。#89434 续段在 `0x180e1fcf5` 直接将输入位置交给 TargetSelector.FindTargets_DISPOSE，随后读取来源用于可选的排除处理，未以前次 traceTarget 直接指定首目标。
- **每跳最近**：`ChainedSelector.DoFindTargets_DISPOSE` #76730 首次从输入位置进行范围查询、最近选择（`0x180a6ea6e..0x180a6ea89`），后续以已选末目标位置再次查询（`0x180a6ebce`、`0x180a6ec63`），再择最近（`0x180a6ed27`）。`ChainedSelectorWithSelectorGroup.DoFindTargets_DISPOSE` #76770 通过子 Selector 查询候选，同样以当前位置开始并逐跳移动搜索原点。
- **去重与优先级**：上述两者的最近比较进入 `ChainedSelectorUtil.GetNearestTargetIndex` #76723；该方法续段按已选择名单排除重复（0x180a6c0c2..ce），实际链术配置允许重复开关为 0。比较地图距离平方（0x180a6c116..13e）；等距时比较仇恨，再取较小 UID（0x180a6c1fe、0x180a6c24e..255）。虚槽 48 身份参见 [Case33 选敌优先级字段](../targeting-pipeline-20261109/priority/fields.json)。
- **固定名单逐项结算**：#89035 的调用顺序（0x180df2bfd、0x180df2c2a）先选择名单再执行 `_HitTargets` #89036；后者续段处理非首跳倍率，并逐项交给命中（0x180df3a81、0x180df3aba、0x180df3af0、0x180df3b17）。具体伤害事件证据另见 [Case26](../../cases/26-arcane-circle-chain-silence.md)。
- **星源绑定**：普攻、S1、S2 三种逻辑弹道分别绑定独立 ChainLightningHitBehaviour；均等待到达才查链名单、未提前固定名单，关闭重复选择，以 `chain.` 键读取倍率及目标数。速度 8，寿命 10 秒，停止原目标保底开关启用。普攻及 S2 的根行动等待弹道无效且行动结束清弹，S1 不等待；具体通用清弹及预算路径已由[陨星补证](../meteorite-s2-lifecycle-20261208/README.md)核实。
- **动画混合边界**：DefaultSkin Mapper 记录 Idle/Attack→Skill_2_Loop 与 Idle→Skill_2_Idle 的 Skill_2_Begin 过渡；`SpineAnimator.PlayAnimation` #65286 在 0x18064612d 调用 `TryApplyCustomMixAnimSettings`，成功则跳过直接设置动画；#65287 的匹配分支（0x180647a3e、0x180647aac）先播放过渡，再将目标动画入队。此证据说明匹配时存在动画先后关系，而非简单视觉叠加；未闭合 S2 切换后的实际 source 动画状态，因此不推导每轮或首轮的固定业务等待。
- **范围**：链术师 1.7 半径与常规 0.85 逐跳倍率见 [PRTS 星源](https://prts.wiki/w/星源)。链愈与链术选择不同候选与空间谓词；不把链术范围和停顿当成公共链动作的配置。

复查代码只用于核对玩法事实，项目不复刻内部容器、动画、美术或客户端工程结构。当前项目按二维坐标、命中圆和已有仇恨权重策略近似，保留严格距离排序及精确平局。来源/目标在弹道飞行时注销、停止与到达同帧等竞态不是运行实测。

从仓库根目录运行，`$game` 为同版本客户端安装目录：

```sh
tools=.agents/skills/arkbattle-native-research/scripts
out=.cache/native-research/chain-targeting
mkdir -p "$out"
uv run --locked "$tools/native.py" --game "$game" --out "$out/hit.json" disasm 89035 89036 89434
uv run --locked "$tools/native.py" --game "$game" --out "$out/select.json" disasm 76722 76723 76730 76733 76770 76773
uv run --locked "$tools/native.py" --game "$game" --out "$out/find-tail.json" disasm-at 0x180e1fcd7
uv run --locked "$tools/native.py" --game "$game" --out "$out/nearest-tail.json" disasm-at 0x180a6bf3f
uv run --locked "$tools/native.py" --game "$game" --out "$out/hit-tail.json" disasm-at 0x180df379c
uv run --locked "$tools/native.py" --game "$game" --out "$out/mix.json" disasm 65286 65287
uv run --locked "$tools/native.py" --game "$game" --out "$out/mix-match.json" disasm-at 0x180647a05
```

Prefab 身份及字段列于 selected.json；定位时沿 [配置调查工具](../../../../.agents/skills/arkbattle-native-research/references/configuration-workflow.md)读取对应 Bundle/SerializedFile/PathID，不另存完整资源。
