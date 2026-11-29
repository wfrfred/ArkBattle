# 资格短路与弹道写入合并

本轮修改两项独立的局部执行路径，不更换底层集合，也不调整 Targeting 筛选顺序。

- Skill 在解析限制和调用 `accepts` 前判断本次 SP 门槛及支付额；Action 在解析限制前判断冷却。`prepare` 前后的完整资格复查保持不变。
- Content 的 `tracking.move` 和 `bolt.move` 改为返回纯运动结果 `position / destination / reached`。一般弹道、弩箭和点燃将连续的寿命及位置更新合并；波登可孢子落地、卡达浮游单元攻击也合并各自的相邻纯状态更新。到期优先、命中防重、伤害及结束回调之前的发布边界不变。

## 实际操作变化

与 [Lifetime 优化](lifetime-index.md) 后的轨迹比较。`normal-9`、`extreme-18` 均执行完整 2100 Tick。

| 场景 | 指标 | 修改前 | 修改后 |
| --- | --- | ---: | ---: |
| normal-9 | Unit 迭代开始 | 43,103 | 41,003 |
| normal-9 | Unit 迭代产出项 | 466,910 | 444,324 |
| normal-9 | Projectile GET | 4,647 | 3,012 |
| normal-9 | Projectile SET | 1,885 | 1,330 |
| extreme-18 | Unit 迭代开始 | 85,217 | 81,017 |
| extreme-18 | Unit 迭代产出项 | 5,805,857 | 5,525,777 |
| extreme-18 | Projectile GET | 352,141 | 254,370 |
| extreme-18 | Projectile SET | 92,168 | 59,375 |

极限战减少 32,793 次弹道 Store 替换（约 35.6%），也即减少相同次数的内部 Map 复制；Projectile 读取减少约 27.8%。Skill 提前拒绝避免了不满足 SP 前提时的候选查询，极限战 Unit 全场迭代产出减少 280,080 项。轨迹不记录 Restriction 及 `accepts` 本身的调用次数，不能用集合统计直接衡量其全部收益。

两个场景的逐 Tick 可观察摘要和最终摘要一致；Unit 写入、Projectile 候选迭代及注销数、其余五类集合的统计均不变。最新完整轨迹位于 Git 忽略的 `.cache/perf-traces/{normal-9,extreme-18}-local-perf.jsonl`，较早版本保留供对照。

新极限战 Projectile 轨迹以原生 Map、平行数组、Radix 完整重放，读取和版本校验均通过，结果保存为 `.cache/perf-traces/extreme-18-local-perf-projectile-replay.json`。

## 完整 Core 耗时

同一 Node.js v24.18.0 / i9-12900F 环境，各场景预热一轮、计时三轮。以下为两项修改的合计效果，不拆分归因。对照数据来自先前 Lifetime 优化的独立测量，非同一会话交替运行。

| 场景 | 历史容量 | 修改前均值 | 修改后均值 | 修改前 P95 | 修改后 P95 |
| --- | ---: | ---: | ---: | ---: | ---: |
| normal-9 | 0 | 0.112 | 0.106 | 0.225 | 0.209 |
| extreme-18 | 0 | 2.020 | 1.790 | 4.891 | 4.322 |
| extreme-18 | 3600 | 1.983 | 1.837 | 4.662 | 4.441 |

单位为 ms/Tick。极限战平均耗时观察到下降约 11.4%（历史模式 7.4%）。保留 2101 份状态的堆增量为 126.76 MiB，前一版本为 126.58 MiB，基本相同。三种运行的可观察摘要、最终摘要及负载验证数据均保持一致。

原始测量结果位于 `.cache/perf-traces/local-perf-bench-{latest,history}.json`。后续持久化集合选型应以本轮新的操作分布为准。
