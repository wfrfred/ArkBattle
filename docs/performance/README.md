# 性能报告

本目录按性能工作线保存实际测量、语义对照、算法取舍与生产接入验收。报告中的数值对应记录的版本、场景和运行条件，不作为 CI 性能门槛。可执行基准与实验工具见 [bench](../../packages/battle/bench/README.md)；大量原始轨迹与机器可读结果保存在 Git 忽略的 `.cache/perf-traces/`，报告中的历史复测命令保留对应版本的入口路径。

## 初始测量与实验

1. [Core 性能基线](baseline.md)：完整十场景、历史保留内存与 CPU profile。
2. [持久化集合微基准](collections-micro.md)：常见集合结构独立比较。
3. [初始实战集合操作分布](collections-trace.md)：真实操作轨迹及第一次候选重放。

## 算法优化与生产选型

4. [Effect 宿主索引](effect-host-index.md)：按宿主直接查询 Effect。
5. [Lifetime 依赖与结束索引](lifetime-index.md)：双向关系与待结束节点索引。
6. [局部执行路径优化](local-perf.md)：Skill／Action 短路、Projectile 写入合并、满阻挡短路。
7. [持久化集合实战选型与生产接入](collections-selection.md)：新轨迹、完整 Core A/B、历史内存及正式接入验收。
8. [生产接入后的 CPU profile](profile.md)：与初始热点对照，定位剩余公共路径开销。
