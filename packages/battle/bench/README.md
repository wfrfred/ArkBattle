# 性能基准

本目录提供可执行的基准测试与实验工具；历史测量、选型结论和生产验收统一记录在 [docs/performance](../../../docs/performance/README.md)。原始轨迹、计时结果等生成数据保存在 Git 忽略的仓库根目录下的 `.cache/perf-traces/`。

| 目录 | 职责 |
| --- | --- |
| [core/](core/README.md) | 整局实战与压力场景、计时、历史内存、CPU profiling |
| [collections/](collections/README.md) | 独立集合微基准与候选实现，另含真实轨迹录制／重放和完整 Core A/B 接入实验 |

## 常用入口

以下命令从仓库根目录运行。

```sh
npm run bench -- --list
npm run bench -- --scenario normal-9,extreme-18 --repeats 3 --history 0
npm run bench:check
npm run bench:collections -- --list
npm run bench:collections:check
npm run bench:collections:trace:check
```

完整场景、测量方式、轨迹格式和候选配置见各目录的说明。常规 Core 基准无需运行集合选型实验，不启用 Web 或美术资源。
