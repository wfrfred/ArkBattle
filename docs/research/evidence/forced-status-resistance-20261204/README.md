# 强制状态抵抗与可抵抗实例清除

2026-12-04。只读 Windows x64 IL2CPP 静态 fallback 与固定数据镜像；不运行游戏，未确认 XLua／热更新或特化入口。PRTS [异常效果（ID 30）](https://prts.wiki/w/异常效果) 当前文档自报参照 CN 客户端 2.8.01，描述持续拒装与每帧清除；静态追踪目的是区分该 flag 的通用清除与内容显式净化，不将社区说明直接提升为当前原生结论。

## 证据与范围

- `native.json` 来源指纹内置：DLL SHA-256 `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`；metadata v29 SHA-256 `b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`。使用共享 `native.py` Native 类及 Capstone 5.0.7。存在 .pdata 分段；仅审读下面所列普通分支，不将完全解码单一段当作全方法完整性。
- NewBuff #66824：0x1806db832 Reset；0x1806db89a 读取 isStatusResistable；若其为真，在 0x1806db8bd–8cc 查有效 flag30，若存在则回收输入并返回 null（0x1806db8ee–8f5）；独立 helper #66884 同一判定。普通异常 Anti 的输入检查在 Reset 前，强制抵抗判定在 Reset 后但仍早于登记和开始动作。
- RemoveAllStatusResistableBuffs #66832：0x1806ed7df–802 逐实例跳过 null 并读取 +0x1f5（见 getter #66609），为真即调用 MarkFinish(true)。该分支不筛 enabled 或期限。Entity wrapper #68090 尾跳转至此。节点 [Execute #99707](Execute-99707.asm) 在 0x181112cb0 调用 Entity wrapper；后者直接调用候选另有 Character 技能强启及双方 DialogState.OnEnter。xrefs 文件仅覆盖直接 E8/E9 候选，需核对指令；不是间接调用枚举。
- Tick #66875 先逐实例检查 needRemove／OnTick，再 OnLateTick，最后 _CheckFinishedBuffs #66881；未找到专门检查 flag30 的清除步骤。所查 OnTick #66647 和 OnLateTick #66648、容器异常 Dirty #66954 及 Buff Dirty #66700 未闭合通用清除。Dirty 调用处的参数 30 是事件编号（_CheckBuffsActionValid／_RunActions），不是 Attributes.GetAbnormalFlag(30)。因此不能用这条证据断言每帧清除不存在；未核实活跃 XLua、特殊行为或其他间接路径。
- [flag-provider.json](flag-provider.json)、[ordinary-anti.json](ordinary-anti.json) 记录分别提供 flag30 与普通异常 Anti(STUNNED,COLD,FROZEN) 的空模板。固定镜像 `17759cc8cdf37388414145d16262a3a06f3ab25e`。
- [start-purification.json](start-purification.json) 的 `char_resistable_abnormal_flag_anti` 开始动作顺序是显式 FinishAllStatusResistableBuffs、派生普通异常 Anti、派生 status_resistable_anti。实际莱辛 S3 的 `lessng_s3[anti]` 同样在开始动作中明确列出这些三个步骤（[固定镜像节点](lessing-purification.json)；[既有 Prefab 摘录](../skill-audit-20261117/lifecycle/result.json#L2554)）；不将镜像和既有 Prefab 指纹误认为已证明与当前 DLL 完全同期。

## 复跑

从仓库根目录运行，`game` 设为实际安装路径，本机为 Steam Proton Prefix 中 Arknights。使用本批输入指纹，其他版本重新定位方法索引。

```sh
skill=.agents/skills/arkbattle-native-research/scripts
export UV_CACHE_DIR="$PWD/.cache/uv"
uv run --locked --offline "$skill/native.py" --game "$game" disasm 66609 66647 66648 66700 66824 66832 66875 66881 66884 66954 68090 99707
uv run --locked --offline "$skill/native.py" --game "$game" disasm-at 0x1806db41d
uv run --locked --offline "$skill/native.py" --game "$game" disasm-at 0x1806c77ce
uv run --locked --offline "$skill/native.py" --game "$game" xrefs 0x1806ed650
uv run --locked --offline "$skill/native.py" --game "$game" xrefs 0x18073efa0
uv run --locked --offline "$skill/native.py" --game "$game" xrefs 0x1806d0000
```

配置摘录按各记录的 `provenance.argv` 原查询复跑。
