# Effect 宿主索引对照

只修改 Effect 的实例集合与宿主成员关系，未替换底层 Store，也未改变 Lifecycle、Lifetime 或其他领域算法。索引设计见[Effect 架构](../docs/architecture/effect.md#存储与查询)。原始对照为 [Core 基线](baseline.md) 与 [baseline 轨迹](collections/trace/results.md)。

## 实际操作变化

重录 `normal-9`、`extreme-18` 两场完整的 2100 Tick 战斗。两者的可观察战斗摘要均与原始基线逐 Tick 一致；Unit、Action、Card、Projectile、Lifetime 的操作计数及遍历消费数量保持原样。

| 场景 | 指标 | baseline | 宿主索引 |
| --- | --- | ---: | ---: |
| normal-9 | 全局 Effect 迭代开始 | 3,692 | 2,100 |
| normal-9 | 全局 Effect 迭代产出项 | 24,966 | 13,805 |
| normal-9 | Effect 实例 GET | 30,112 | 31,650 |
| extreme-18 | 全局 Effect 迭代开始 | 48,901 | 2,100 |
| extreme-18 | 全局 Effect 迭代产出项 | 9,028,836 | 622,699 |
| extreme-18 | Effect 实例 GET | 1,303,922 | 1,401,923 |

极限战全局遍历产出减少约 **93.1%**，只剩每 Tick 的正常 Effect 推进。`forHost` 现在读取宿主成员 Ref，再从同一版本的 Store 取得对应实例，所以实例 GET 略增；这不是重复遍历所有 Effect。新 `EffectHost` 索引在极限战发生 58,301 GET、11,454 SET、46 DELETE 及 11,500 次 Map 复制，没有全量遍历；普通实例替换不触及索引。

`ITERATE` 压缩行数本身不是工作量：改为按宿主查找后，新的 GET 记录可以使轨迹文件变大，即使实际访问对象显著减少。完整轨迹在 Git 忽略的 `.cache/perf-traces/{normal-9,extreme-18}-effect-host.jsonl`，原始 baseline 轨迹保留。极限战新 `Effect`／`EffectHost` 轨迹以原生 Map、平行数组及 Radix 完整重放，读取和版本校验全部通过。

## 完整 Core 耗时

同一 Node.js v24.18.0 / i9-12900F 环境，分别预热一轮、计时三轮，使用原始默认 Tick 数。记录均值及 P95（ms/Tick）。baseline 数字来自先前基准而非同一会话交替测量，因此轻微差异可能受运行环境波动影响。

| 场景 | 历史容量 | baseline 均值 | 新均值 | baseline P95 | 新 P95 |
| --- | ---: | ---: | ---: | ---: | ---: |
| normal-9 | 0 | 0.124 | 0.111 | 0.252 | 0.218 |
| extreme-18 | 0 | 2.354 | 2.182 | 6.012 | 5.390 |
| extreme-18 | 3600 | 2.369 | 2.249 | 5.854 | 5.511 |
| effects-300 | 0 | 17.912 | 18.209 | 19.471 | 20.043 |

四种运行的可观察摘要均与 baseline 对应场景一致。极限战只保留当前状态的均值观察到约 7.3% 的下降；历史模式的保留堆增量从约 118.7 MiB 变为 123.1 MiB（实际 2101 份状态），反映宿主索引本身也占空间。密集 DURATION Effect 场景仍受逐实例 Store 全量复制限制，本轮索引并未解决这一成本。

复测原始结果保存在 `.cache/perf-traces/effect-host-bench-{latest,history}.json`。后续选型应使用新轨迹，不再把已消除的宿主全局扫描纳入 Effect 容器负载。
