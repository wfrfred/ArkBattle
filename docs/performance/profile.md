# 生产接入后的 CPU profile

Core：`0a2a4117`；基准目录整理后在 `7961a2c2` 采集。Node.js v24.18.0，Intel Core i9-12900F。与[初始性能基线](baseline.md)中的两个完整场景使用相同输入、默认 Tick 数、一次预热和无历史模式；另外补测保留历史的极限战。本次为 V8 CPU 采样，不以 profiler 的墙钟耗时取代[正式计时结果](collections-selection.md#7-生产接入)。

```sh
npm run bench -- --scenario extreme-18 --profile .cache/perf-traces/profiles/production-extreme-18.cpuprofile
npm run bench -- --scenario effects-300 --profile .cache/perf-traces/profiles/production-effects-300.cpuprofile
npm run bench -- --scenario extreme-18 --history 3600 --profile .cache/perf-traces/profiles/production-extreme-18-history.cpuprofile
```

以下按 `samples` 对应的 `timeDeltas` 加权统计叶子栈帧的自身采样时间；同一个函数出现在多个调用栈中归并，模块汇总采用互斥的源码路径分类。V8 内联、采样间隔及 inspector 自身开销均影响归属，不把自身采样比例等同于完整领域调用时间。

## 极限 18 人战（2100 Tick）

初始 profile 4739 个样本、约 5164 ms 采样时间；生产版 2282 个样本、约 2510 ms 采样时间。以下同时列绝对采样时间与比例，避免把总耗时下降后相对占比升高误判为回退。

| 源码模块（自身） | 初始 ms / 占比 | 正式 ms / 占比 |
| --- | ---: | ---: |
| Lifetime | 1149.6 / 22.3% | 25.2 / 1.0% |
| Store 与持久化集合实现 | 401.6 / 7.8% | 103.5 / 4.1% |
| Battlefield Unit 写入 | 206.8 / 4.0% | 6.5 / 0.3% |
| Query | 505.4 / 9.8% | 333.9 / 13.3% |
| Targeting | 465.4 / 9.0% | 372.6 / 14.8% |
| Contribution | 142.4 / 2.8% | 121.5 / 4.8% |
| Blocking | 99.2 / 1.9% | 87.4 / 3.5% |
| GC | 256.8 / 5.0% | 113.7 / 4.5% |

生产版自身采样热点：

| 函数 | 采样 ms | 占比 |
| --- | ---: | ---: |
| Query.filter | 274.8 | 10.95% |
| Targeting.inRange 谓词 | 228.3 | 9.09% |
| Targeting.damage 谓词 | 132.5 | 5.28% |
| GC | 113.7 | 4.53% |
| replaceAt | 101.7 | 4.05% |
| Contribution.resolveEntries | 98.7 | 3.93% |
| Vec2.add | 82.0 | 3.27% |

按样本栈中最外侧可识别的阶段归并，Action 推进约 37.6%，Projectile 推进约 17.8%，Skill 推进约 9.0%，Movement 约 7.9%，Blocking 约 7.1%，Effect 推进约 5.2%。其余阶段和没有对应栈帧的样本保留在剩余部分。阶段累计比例与上表自身比例不可相加。

保留历史的极限战实际保留 2101 份状态，2261 个样本、约 2479 ms 采样时间。Query／Targeting 自身比例为 13.1%／12.1%，GC 6.3%，Lifetime 0.7%，Store 与持久化集合 4.4%，Contribution 4.8%。与无历史模式的大方向一致，GC 权重略增。

## Effect 压力（300 宿主、300 Tick）

初始 4951 个样本、约 5342 ms 采样时间；生产版 280 个样本、约 318 ms 采样时间（包含 inspector 收尾）。生产版场景明显缩短，细分热点排序的采样误差较大。

| 源码模块（自身） | 初始 ms / 占比 | 正式 ms / 占比 |
| --- | ---: | ---: |
| Store | 4285.7 / 80.2% | 7.6 / 2.4% |
| 持久化集合实现 | 0 / 0% | 39.1 / 12.3% |
| Lifetime | 419.2 / 7.8% | 4.8 / 1.5% |
| Battlefield Unit 写入 | 91.3 / 1.7% | 3.3 / 1.0% |
| GC | 218.3 / 4.1% | 10.7 / 3.4% |

`Store.replace` 自身由约 79.1%（4227.5 ms）降至约 2.4%（7.6 ms），即使加上新集合实现的自身采样也不再是压倒性瓶颈。生产版较高的自身归属为 `replaceAt`、Effects 宿主索引登记／注销、Effect.advance、Radix 遍历与写入等；不足以用这一短 profile 的数个百分点决定新的专项重构。

## 结论

- 原先支配极限战的 Lifetime 全图扫描和原生 Map 整体复制已不再是主要热点，这与重录和正式性能基准相符。
- 真实极限战的主要剩余成本转为共享 Query 和 Targeting，其次为 Contribution 解析、不可变字段写回、几何计算及 Blocking。Query.filter 的自身归属可能含内联的谓词计算，不能直接把 10.95% 都视为迭代器抽象开销。
- 若继续 Perf，应优先查看公共候选筛选、几何计算及 Contribution 的重复解析，使用实际调用分布验证，不按个别干员逐一优化，也不只因占比增加引入新的空间索引。

原始五份 CPU profile 保存在 `.cache/perf-traces/profiles/`（Git 不追踪）；初始两个文件来自先前采集的 `/tmp/arkbattle-{extreme-18,effects-300}.cpuprofile`，现已复制留存。
