# 镜匠 EP-03：爆发同步重入与恢复控制器

取证日期 2026-12-04。仅选普通 native 分支，不运行游戏、不核实活跃 XLua，不决定 ArkBattle 实现政策。本批从现有[案例25](../../cases/25-elemental-burst-recovery-timing.md)的重入窗口出发，重新定位当前客户端的 EP 写入、根 Buff 同步安装、恢复状态写入、常规结束与缩时消费。具体镜匠接收转换资格及内容绑定另有同日证据；本批不把引擎可重入推成任何配置下都必然重入。

## 输入和复查

| 文件 | 大小 | SHA-256 |
| --- | ---: | --- |
| GameAssembly.dll | 225162728 | `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81` |
| Arknights_Data/il2cpp_data/Metadata/global-metadata.dat | 47084612 | `b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084` |

metadata v29；原始映像基址 `0x180000000`；共享 `native.py` 指纹和 Capstone 版本保存在 JSON。方法名/索引/VA 仅适用于此输入。[`selected-native.json`](selected-native.json) 保留决策区间的指令地址、字节、调用身份和所属解码区间哈希；其中 `instructions` **仅所选指令**，`rangeEnd` 和 `fullyDecodedSourceRange` 描述其来源区间，并不表示所选摘录完整。[`selected-metadata.json`](selected-metadata.json) 保留控制器全部实例字段与相关方法签名、Entity 相关虚 slot。

从仓库根目录，设置 `game` 为相同指纹的安装路径，运行：

```sh
skill=.agents/skills/arkbattle-native-research
batch=docs/research/evidence/caledo-ep-controller-20261204
export UV_CACHE_DIR="$PWD/.cache/uv"
uv run --locked --offline "$skill/scripts/replay.py" "$batch" --game "$game" \
    --out .cache/native-research/caledo-ep-controller-replay --method 68304 --method 68303 --method 68302 --method 68296
```

`replay.py` 先核对输入指纹；由于本客户端存在多个连续 `.pdata` 分段，首次入口反汇编可能只覆盖 prologue。对摘录中各记录的 `address` 追加 `native.py disasm-at`，复读所选指令所在分段。例如：

```sh
uv run --locked --offline "$skill/scripts/native.py" --game "$game" \
    --out .cache/native-research/caledo-ep-controller-replay/on-break-body.json disasm-at 0x18075cf4a
uv run --locked --offline "$skill/scripts/native.py" --game "$game" \
    --out .cache/native-research/caledo-ep-controller-replay/start-body.json disasm-at 0x18075ddb4
uv run --locked --offline "$skill/scripts/native.py" --game "$game" \
    --out .cache/native-research/caledo-ep-controller-replay/create-body.json disasm-at 0x18075d8b5
```

其余记录的方法及分段入口可直接从所选 JSON 获取；无方法的 `0x180005610` 是相关虚派发 helper。同样可用 `--method` 查其他登记方法。复查不要覆盖历史文件。

## 直接证据

- `Entity.SetEpInternal` #68167：`0x18074042e` 通知可归零，`0x1807404de` 写本型 EP；耗尽分支 `0x180740565` 写 FP(0)，`0x1807405c2` 同步调用 `OnElementBreak`。不是先将全部型清零才创建爆发。该普通写入路径不先比较旧 EP 是否为正：`0x180740509` 的 LE 条件针对本次写入的限幅值；已为零的型再次被直接写零仍可调用 OnElementBreak。OnElementBreak 自身也无外层同型特判（只看 NONE / 恢复 flag）。这不等价于已经证明普通 Modifier 对当前零值一定提交，更不证明实际内容无限递归。
- `OnElementBreak` #68304：`0x18075cf31..44` 已在恢复则提前返回；读取本次配置与所选 duration（`0x18075d047/d057`），`0x18075d073` 写实例 `recoveryType`，`0x18075d094` BeforeStart，`0x18075d0a7` _CreateBrokenBuff，`0x18075d0b5` _StartEPRecovery。后两次调用都取当前栈帧的同一个 duration（xmm6）。
- `_CreateBrokenBuff` #68302：`0x18075d8db` 清追踪列表 size，`0x18075d8ed` Array.Clear；将该次 duration 赋给黑板（`0x18075d945`），`0x18075d99a` AddBuffById 完整安装，返回非空的引用于 `0x18075d9b7` 追加到控制器当前列表。清除的是引用列表，并不是终止先前 Buff。
- 根 Buff 的开始动作是同步的：#68083 AddBuffById `0x18073233d` → #68079 AddBuff `0x180732c28` → #66824 NewBuff：`0x1806db832` Reset、`0x1806db9ca` 调 OnStart。#66644 OnStart 于 `0x1806c70ff..7105` 调 _RunActions(event0)，`0x1806c710c` 才令 started=true；NewBuff 返回前先检查结束（`0x1806db9ec`），再从正常启用入口 `0x1806dba39` 继续。
- `_StartEPRecovery` #68303：`0x18075dddf/dded` 写 `m_epRecoverTotal/m_epRecoverElapsed`，`0x18075ddf6` setter true，`0x18075de1d` SetAllEpInternal(0,true)。#68296 setter `0x18075e2db..df` 相同 bool 直接返回；不同则 `0x18075e315` 写 flag，启恢复时 `0x18075e41e` AddModifier、`0x18075e488` OnEPBreakStart。#68307 `get_abnormalFlagMask` 返回 `1<<0x15`（EPFreeAll）。故恢复标志及 EPFreeAll 均晚于根的同步开始动作，先于启动路径的全部 EP 清零。
- 控制器全部实例字段仅一份 type(+0x10)、owner(+0x18)、flag(+0x20)、追踪列表(+0x28)、total(+0x30)、elapsed(+0x38)。#68166 SetAllEpInternal `0x18073fcdc..fd2a` 遍历元素 1..5 并调用 SetEpInternal；各型触底再次调用 OnElementBreak 时，已启恢复的入口检查阻止再次建立爆发。
- #68299 OnTick `0x18075d377..3be` 读取速度、累加进度并比较；未到期 `0x18075d40a..429` 按比例写全部 EP，到期 `0x18075d463` 写满，`0x18075d488/496` 清 total/elapsed，`0x18075d49f` setter false。MaxEP 读取调用 `0x180005610`（helper 按 slot 派发），当前 Entity.get_maxEp #67987 slot80；启动非正预算分支直接虚表 +0x640 同样写满。
- #68296 setter false：`0x18075e30c` OnBeforeEPBreakFinish，`0x18075e315` flag=false，`0x18075e344` RemoveModifier，`0x18075e35d` 取当前 type 用以通知事件 0x2b，`0x18075e3ba` OnEPBreakFinish，`0x18075e3d3/e3ec` 清追踪列表。未按列表逐项 MarkFinish，也未在该收尾将 recoveryType 清为 NONE。
- 普通独立 Buff 时钟：#66613 Reset 从黑板读取本 Buff 寿命参数 `0x1806c86bd..ca` 写 +0x80，fallback 配置寿命，转换后 `0x1806c8765` 写回；`0x1806c878f..87a3` 初始化 +0x88 剩余时长。字段身份和普通 LIMITED 语义也由[旧版 Buff 字段及生命周期](../elemental-zero-duration-20261105/buff/metadata.json)提供交叉证据。#66875 BuffContainer.Tick `0x1806ee812` → #66647 Buff.OnTick：`0x1806c783b..7842` 单个 Buff 剩余时间减本次预处理 dt，`0x1806c785c..787f` 到期处理。容器 `0x1806ee83a` FinishAndRemove，#66889 MarkFinish/OnFinish；#66645 `0x1806c4a80` 清派生、`0x1806c4a9f` event1、`0x1806c4b2b` Entity.OnBuffFinish。#68226 普通 Entity.OnBuffFinish 仅通知事件 0x11、移除 Buff 特效及音频逻辑，不结束恢复控制器；具体内容监听仍独立成立。
- #68300 ReduceEpBreakCooldownDuration `0x18075d5cf/5f0` 遍历追踪引用，`0x18075d618/d634` 检查有效性、`0x18075d62a` SubtractRemainingTime、`0x18075d653` 移除无效项；`0x18075d686` total-=delta，`0x18075d6c4` clamp0，`0x18075d6cd` 调 #68301 Refresh，其 `0x18075dc9e` 即时按进度重算全部 EP 或 `0x18075dcfe` 写满，`0x18075dd23/dd31/dd3a` 清计时并退出恢复。与普通 OnTick 不同，此入口会缩短仍有效的追踪 Buff。

## 条件性结论：外 A → 内 ANGER

若 A 根的同步 ON_START 业务引起同一宿主 ANGER 耗尽且通过接收路径，内层 OnElementBreak 在外层恢复 flag/EPFreeAll 尚未建立时进入。若两次都满足成功安装且时长正的普通条件，顺序为：

1. 外 A 写 recoveryType=A，开始安装 A，追踪列表清空；其当前 AddBuffById 尚未返回。
2. 内 ANGER 写 recoveryType=ANGER，清追踪列表、安装 ANGER 并追加其引用；内层 _StartEPRecovery 写 ANGER 预算与 elapsed=0、置 true 并登记 EPFreeAll、发开始通知，随后清全部 EP。
3. 返回外 A 的开始动作及 AddBuffById，外层追加 A 的引用（此前内层追加的 ANGER 引用仍在）。外层 _StartEPRecovery **不重写 recoveryType**，但用 A 自身栈帧保存的 duration 覆盖 total，重置 elapsed=0。flag 已 true，setter 同值短路，不再次登记 EPFreeAll 或发开始通知；仍执行全部 EP 清零。

最终状态为 **一份恢复时钟（type=ANGER、total=A 的预算、elapsed=0）而不是两轮并发恢复**。两个根 Buff 各自按此前安装的寿命及派生关系维持。旧固定表的五型不同根 key、时长见 [static-inputs.json](../resource-mechanisms-20261114/recovery-elemental/static-inputs.json)；LIMITED / durationKey=ep_break_duration 的根配置见 [旧四型 BuffDB 镜像](../elemental-zero-duration-20261105/templates/buffdb-mirror.json) 及 [旧 ANGER 内容](../anger-20261116/content.json)。这些是旧版配置交叉依据，不冒充本次新客户端完整 BuffDB 提取。两根在普通不同 key、无互斥覆盖／外部清理条件下可并存；各自常规到期并不是恢复完成的触发器。控制器按最后写入的预算结束、填满 EP 并解除 EPFreeAll；结束通知用当前 type。普通结束不因 ANGER 或 A 某个根先到期自动提前，不自动终止仍在存活的另一根。显式缩时可消费追踪引用与恢复预算，其他内容监听／特化／活跃 XLua 未穷尽。

这是一条由调用顺序和字段写入推导的静态重入结果，不是本次实机观测；是否产生内层爆发还需镜匠转换和具体伤害分支证据。

## 当次实际爆发模板交叉核对

[roots.json](roots.json) 投影同一安装客户端的 Holder 中 576、1162、1163、1165、6891、6892 六项模板：我方 Character 的侵蚀／灼燃根在开始动作同步创建相应子项，再施加物理／法术 HP 伤害；狂躁根在该分支创建不绑定根结束的 `ep_break_anger_char`，后者开始时创建自己的攻速派生项，周期事件施加真实伤害，未发现触发开始时的物法伤害。该投影只含决定调用和寿命的字段、不保留表现资源。

另外从本机资料镜像只读选取更新提交 `9a71210244df6a1db918b9637a43418c4727a5fd` 的两个表，未变更项目固定子模块。当前镜像 WATER／FIRE 对我方角色均为十秒、ANGER 为十五秒；根均为各自 LIMITED／ep_break_duration，狂躁 Char 子项亦为 LIMITED、周期一秒。三种根不负责声明 EPFreeAll。镜像中的 EP 表 SHA 与前批固定记录相同，独立说明镜像证据与安装资源并非实机观测。原生普通控制器结束不终止剩余独立输出。

复查命令（使用上文相同 game 与 repo 根目录）：

```sh
python3 -B "$batch/extract-roots.py" --game "$game" --out .cache/native-research/caledo-ep-controller-replay/roots.json
```

该脚本校对实际 Holder 指纹及只读镜像版本、表字节哈希，再投影相同选择范围。
