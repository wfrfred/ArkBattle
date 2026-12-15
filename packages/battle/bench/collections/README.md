# 持久化集合选型实验

此目录仅用于比较数据结构，不参与 ArkBattle Core 的构建。在选择生产实现前，使用相同的键语义和写入负载实测各候选的代价。

第一轮测量与建议见[集合微基准报告](../../../../docs/performance/collections-micro.md)。

实际战斗操作分布及候选重放见[真实集合操作轨迹](trace/README.md)。

最新真实轨迹、完整 Core A/B 及历史保留内存结果见[实战选型报告](../../../../docs/performance/collections-selection.md)，实验接入方式见[完整 Core 集合候选接入](integration/README.md)。

## 目录

- `micro.mjs`：集合独立微基准。
- `candidates/`：实验候选实现及其语义测试。
- [trace/](trace/README.md)：真实 Core 操作轨迹录制与候选重放。
- [integration/](integration/README.md)：在完整 Core 中替换候选的 A/B 实验。

## 候选

| 候选 | 结构 |
| --- | --- |
| `copy-map` | 原生 Map，全量复制，历史选型基线 |
| `avl` | 持久化 AVL，复制搜索路径并保持平衡 |
| `btree-8` / `btree-16` | 持久化 B-tree，最小度数为 8 / 16，分裂、合并与再平衡 |
| `chunk-32` / `chunk-64` / `chunk-128` | 分块持久化数组，复制块目录及被修改的单块 |
| `radix-32` | 每层 32 路的持久化向量 Trie，仅复制对应路径，允许稀疏键 |
| `hamt-32+radix-32` | 32 路位图 HAMT 作为身份索引，向量 Trie 保留登记顺序 |
| `small-array` | 实战轨迹后新增的对照：平行键／值数组，有序线性查找，替换时只复制值数组 |

这些并非成熟第三方库的速度排行榜，而是本仓库 JavaScript 原型的比较。由于 `Ref` 的对象身份和登记顺序都是 Core 契约，不能直接用数字 Unit ID 或无序哈希遍历替代现有 Map。树及分块候选通过同一种有序适配方式提供对象键：身份索引将对象映射到登记槽位，实际值存于按槽位排列的第二棵树或分块数组。`small-array` 直接按对象身份查找键数组。覆盖已有键不改变顺序；删除后重插入追加到末尾；历史版本和分叉保留独立的登记槽位。实验的对象身份 token 仅用于索引，不作为 BattleState 的业务身份。

## 运行

以下命令从仓库根目录运行。

```sh
npm run bench:collections:check
npm run bench:collections -- --list
npm run bench:collections
```

默认分别测试 4、30、100、300、600、1000 项；60 个合成 Tick，每种负载三轮，历史容量为 0 和 120（本轮最多实际保留 61 份）。指标包括：

- 随机读取（10% 缺失键），ns/get。
- 登记顺序的全量值遍历，ns/value。
- 密集更新：每 Tick 逐个更新所有值。
- 稀疏更新：每 Tick 更新约 10% 的值。
- 创建／删除：每 Tick 删除约 10% 的键并补入相同数量，其中包含重插原键及新的 Ref 对象；观察槽位增长带来的影响。
- 创建／删除后的全量遍历成本，检查稀疏登记槽对读取的影响。
- 各写入负载的中位均值、P95、强制 GC 后堆内存增量，以及结果校验摘要。

值和键均为对象；每次写入创建新值，读取和遍历独立于写入测量。预热和初始化不计入时间。保留 Tick 边界版本，不人为保留每次单项写入的短命中间版本。这仍是集合微基准，不能替代完整战斗 profiling。

```sh
npm run --silent bench:collections -- --sizes 100,300,600 --ticks 120 --repeats 3 --history 0,120 --json
npm run bench:collections -- --sizes 100,600 --ticks 300 --workloads churn
```

单独的随机操作测试以原生 Map 为参照，验证路径复制、旧版本、键身份、登记顺序、删除重插入和分叉。决定候选后，还需要用完整的 Core 性能场景评估实际读写比例及常规小集合的开销。
