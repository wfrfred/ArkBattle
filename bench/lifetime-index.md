# Lifetime 依赖与结束索引对照

在 [Effect 宿主索引](effect-host-index.md) 的基础上，Lifetime 节点记录直接依赖者，状态另存按首次接受请求顺序排列的 `endings`。登记、绑定、解绑和收尾同步维护边的两端；动态 `bind` 直接查询节点登记顺序，不维护额外排序索引。`request` 仅访问直接依赖者，`settling` 直接检查 `endings`，`drain` 从待结束节点中选择首个没有未完成依赖者的节点。完整的同步重入约定见 [Lifetime 架构](../docs/architecture/lifetime.md)。

## 实际操作变化

重录 `normal-9`、`extreme-18` 的完整 2100 Tick 战斗，与紧邻本次修改前的 Effect 宿主索引轨迹比较。两场战斗的逐 Tick 可观察摘要及最终摘要一致；其余六类集合的操作统计完全一致。

| 场景 | 指标 | 修改前 | 修改后 |
| --- | --- | ---: | ---: |
| normal-9 | Lifetime 迭代开始 | 1,195 | 0 |
| normal-9 | Lifetime 迭代产出项 | 30,376 | 0 |
| normal-9 | GET | 740 | 2,553 |
| normal-9 | SET / DELETE | 656 / 654 | 1,061 / 327 |
| normal-9 | Map 复制 | 983 | 983 |
| extreme-18 | Lifetime 迭代开始 | 45,205 | 0 |
| extreme-18 | Lifetime 迭代产出项 | 21,382,983 | 0 |
| extreme-18 | GET | 55,553 | 126,767 |
| extreme-18 | SET / DELETE | 24,576 / 24,006 | 45,046 / 12,003 |
| extreme-18 | Map 复制 | 36,579 | 36,579 |

两场战斗都不再显式遍历 Lifetime 全图。额外 GET / SET 来自维护和查询双向依赖边；接受请求时不再通过删除并重新登记节点表达结束顺序。数据不包含原生 `new Map(nodes)` 内部的复制遍历，此成本依然存在。罕见的动态 `bind` 仍按需遍历登记顺序；`drain` 仍可能反复检查尚未完成的请求，但不再扫描未请求结束的节点。

原始及修改后的轨迹均保留在 Git 忽略的 `.cache/perf-traces/`，其中本次使用 `{normal-9,extreme-18}-lifetime.jsonl`；后续选型应使用新的 Lifetime 操作分布。

极限战新 Lifetime 轨迹以原生 Map、平行数组及 Radix 完整重放，读取和版本校验全部通过（结果见 `.cache/perf-traces/extreme-18-lifetime-replay.json`）。这一轮仅验证轨迹和候选实现兼容性，不据单次重放耗时决定集合选型。

## 完整 Core 耗时

同一 Node.js v24.18.0 / i9-12900F 环境，各场景预热一轮、计时三轮，使用原始默认 Tick 数。比较对象为 [Effect 宿主索引对照](effect-host-index.md) 的修改后结果。两次测量不在同一会话交替运行，微小差异不能据此认定为性能回退或提升。

| 场景 | 历史容量 | 修改前均值 | 修改后均值 | 修改前 P95 | 修改后 P95 |
| --- | ---: | ---: | ---: | ---: | ---: |
| normal-9 | 0 | 0.111 | 0.112 | 0.218 | 0.225 |
| extreme-18 | 0 | 2.182 | 2.020 | 5.390 | 4.891 |
| extreme-18 | 3600 | 2.249 | 1.983 | 5.511 | 4.662 |
| effects-300 | 0 | 18.209 | 17.437 | 20.043 | 19.568 |

单位为 ms/Tick。极限场景仅保留当前状态的平均耗时观察到约 7.5% 的下降；保留历史时约 11.8%。历史模式保留 2101 份状态，回收后的堆增量从 123.09 MiB 增至 126.58 MiB，反向依赖列表及新结束登记有一定空间成本。四种运行的逐 Tick 可观察摘要、最终摘要及负载验证数据均与修改前一致。

密集 Effect 场景仍有大量逐实例 Store 更新和 Map 复制成本，本轮并未更换任何底层集合。复测原始结果保存在 `.cache/perf-traces/lifetime-bench-{latest,history}.json`。
