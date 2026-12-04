# EP-03 后续：宿主失去存活资格与重入零预算

2026-12-05 仅核实两个追加的控制流边界。在此前 [EPController 取证](../caledo-ep-controller-20261204/README.md) 的普通静态 native 路径上复用昨日原体；未启动游戏、未核实活跃 XLua、未遍历死亡／回收／复活的完整链。本批不宣称当前标准配置有零秒爆发，也不据静态指令替项目决定死亡生命周期政策。

## 来源和复查

本机客户端 DLL、metadata 的 SHA-256 于 2026-12-05 重新读取，分别与 2026-12-04 归档完全相同：

- DLL（225162728 bytes）：`814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`；
- metadata v29（47084612 bytes）：`b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`。

[昨日 selected-native.json](../caledo-ep-controller-20261204/selected-native.json) 保留主体写点、setter、安装链和零寿命分支；[selected-metadata.json](../caledo-ep-controller-20261204/selected-metadata.json) 保留字段与 `Entity.get_alive`（#67884，slot40）／`get_maxEp`（#67987，slot80）身份。本批 [supplement-native.json](supplement-native.json) 仅从同指纹的原始分段缓存追加此前未选中的 #68303 入口及出口、#68166／#68167 的 force 实参与 alive 分支。记录 `instructions` 为选中摘录，不是完整方法；区间哈希和解码标记沿用来源。

复跑（从仓库根目录，先设置 `game` 为对应安装路径）：

```sh
skill=.agents/skills/arkbattle-native-research
batch=docs/research/evidence/caledo-recovery-boundaries-20261205
export UV_CACHE_DIR="$PWD/.cache/uv"
uv run --locked --offline "$skill/scripts/replay.py" "$batch" --game "$game" \
    --out .cache/native-research/caledo-recovery-boundaries-replay
```

对于存在多 .pdata 分段的方法，参照昨日 README 从相同输入用 `native.py disasm-at` 复读原生分段：#68304 的 `0x18075cf4a`、#68303 的 `0x18075ddb4` 与尾分段 `0x18075dec5`／`0x18075dee8`、#68296 的 `0x18075e270`。补充材料没有复制昨日主体。

## N：没有安装返回后的 alive 或离场保护

- #68304 `OnElementBreak` 在 `0x18075cf31..44` 只做已有恢复 flag 的入口检查。其普通分支于 `0x18075d0a7` 调用 `_CreateBrokenBuff`；返回后 `d0ac/d0af/d0b2` 只准备参数，紧接 `d0b5` 调用 `_StartEPRecovery`。未重新查询 alive、离场、当前恢复 flag、安装结果或 type。
- #68303 `_StartEPRecovery` 本身无上述资格分支。静态初始化及 XLua 覆盖分流之后，直接 `0x18075dddf/dded` 写 total/elapsed，`ddf6` setter true，`de1d` SetAllEpInternal(0,true)。owner 的 `de08..0b`、零预算路径的 `de48..4b` 是空引用检查，指向 `dee8` 异常出口，而非正常结束的死亡守卫。setter #68296 同样只判断 bool 是否改变及需要访问的引用非空，未检查 alive。
- #68166 `SetAllEpInternal` 的 `0x18073fc26` 保存 force 参数；`fcae..fcbc` 调用虚表 `+0x3c0`（slot40，即 get_alive），`fcbe..fcc5` 是 `alive || force` 的准入，`fd06/fd10` 将相同 force 传给每个 SetEpInternal。#68167 `0x1807402ff` 保存 force，`0x18074039a..3a8` 同样调用 slot40，`3aa..3b6` 明确允许 force=true 通过 alive=false；后续走普通写入，并未在此因死亡退出。

**I：** 若一次开始输出把宿主同步击杀／令其离场，但安装调用正常返回、原控制器、owner、属性、Buff 容器、EP 数据等仍可访问，则原外层调用继续执行恢复启动；死亡本身不是阻止该调用的一项检查，内部强制写入也不会因 alive=false 自动短路。尚未确定死亡、移除的所有消费者是否先 reset/dispose 控制器、调用是否总能正常返回、离场后状态清理的实际时序，因此不能保证任意死亡／离场场景最终保留有效恢复标记、EPFreeAll 或通知。异常／回收分支与热更仍是边界。

## N/I：外层 duration=0，内层已经建立正预算

假设正常同步开始输出确实触发内层 ANGER，内层已正常返回、flag=true、type=ANGER、total>0；外层以零 duration 正常返回，之后通知／EP 写入的业务回调没有另行改变同一控制器。下表为这些普通指令得出的顺序：

| 顺序 | 操作及状态 | 直接证据 |
| --- | --- | --- |
| 1 | 对通常 LIMITED、寿命未被内容改变的零外根，ON_START 完成后即时检测结束、清理并返回 null，不将该根追踪引用追加；内层有效追踪引用仍在。 | #66824 `0x1806db9ec` 检 finished；`ba0b` FinishAndRemoveBuff，`ba10/ba12` 返回 null；#68302 `0x18075d99f/d9a2` 仅非空返回追加。 |
| 2 | 覆盖唯一预算 total=0、elapsed=0，不写 type（仍 ANGER）。 | #68303 `0x18075dddf/dded`。 |
| 3 | setter true 同值短路；无重复恢复开始事件、不重复登记 EPFreeAll。 | #68303 `ddf6`，#68296 `0x18075e2db..df`。 |
| 4 | 强制将五型 EP 清零（此时仍 active 并提供 EPFreeAll）。 | #68303 `0x18075de1d`。 |
| 5 | 重新读取当前 total（不是直接比较传入的旧参数），若 ≤0，则获取当前 MaxEP 并强制填满五型。 | #68303 `de22/de38..3f`；`de68..79` 虚调用 slot80；`de87` SetAllEpInternal(max,true)。 |
| 6 | 再把 total 钉到0；没有再写 elapsed（已在步骤2写零）。调用 setter false。 | #68303 `dead/deb6`。 |
| 7 | 先发 BeforeFinish；这时全部 EP 已填满、type=ANGER、flag 仍 true，且原控制器的 EPFreeAll 尚未撤下。 | #68296 `0x18075e30c`。 |
| 8 | 清 flag 并移除自身属性 modifier（包括其 EPFreeAll 贡献；若其他来源也提供 EPFreeAll 则仍可生效）。 | #68296 `e315/e344`。 |
| 9 | 读取当前 recoveryType=ANGER 发 eventPool 0x2b，再派发 BuffContainer.OnEPBreakFinish。此时 flag 已 false，该控制器的 EPFreeAll 已撤。 | #68296 `e35d/e38b/e393/e3ba`。 |
| 10 | 清剩余追踪列表（size=0／Array.Clear），不逐项 MarkFinish；不把 recoveryType 写为 NONE。 | #68296 `e3d3/e3ec`。 |

故**在同一同步调用内结束**：无额外 Tick 等待，不再恢复持续到内层正预算到期；普通最终状态是五型 EP 均满、total=elapsed=0、flag=false、不再提供该控制器的 EPFreeAll、追踪列表空、内层 type 字段仍留 ANGER（不代表恢复仍在进行）。内层狂躁独立 Effect 不因控制器清引用而必然消失，按自身期限与内容派生关系继续；零外根已即时清理也不能回滚此前同步输出。恢复开始／结束各一次属于内层开启、外层零预算关闭；外层不重复发开始通知。若特殊 Buff 内容改变寿命、回调额外触发或修改恢复状态，不能把此表当成完整运行时保证。

## 项目待审不变量（建议，不是原生事实）

- 若项目生命周期要求失去资格的实体不得保有新控制器状态或派发恢复通知，应保留／引入明确的宿主资格检查及与销毁清理一致的原子收尾，处理已发生的开始输出但不得用迟归的外层 continuation 重建已销毁状态。这是有意区别于普通 native 无 guard 的项目安全边界，不能误写为复制原生检查；是否对 dead-but-still-present 也终止由生命周期契约决定。
- 对仍有效宿主，嵌套期间只有一份 ACTIVE 恢复；总预算可以被外层覆写为零，须同步走正常 Finish 语义（全部 EP 先填满，BeforeFinish 到达时仍 ACTIVE，撤资格后才发 Finish，最后释放追踪关系），不能保留零预算 ACTIVE 直到下一次更新或丢失已经发生的 Start/Finish。维持单独的实际 Effect 生命周期；控制器清引用不等于 Effect 被移除。
