# 初始 Core 性能基线（2026-11-30）

Core 版本 `a23a070c`；Node.js `v24.18.0`，Linux x64，Intel Core i9-12900F。同一环境依次执行两种历史模式，各场景预热一轮、计时三轮，使用其默认 Tick 数。以下是本机测量值，不是 CI 门槛。

以下是记录时的命令与历史文件路径；当前整局基准入口见 [Core 性能基准](../../packages/battle/bench/core/README.md)。

```sh
npm run build
node --expose-gc bench/run.mjs --scenario all --repeats 3 --warmup 1 --history 0 --json
node --expose-gc bench/run.mjs --scenario all --repeats 3 --warmup 1 --history 3600 --json
```

## 时间与保留堆

每 Tick 耗时单位为 ms；历史堆增量是历史模式中测完后强制 GC 的 heapUsed 相对运行前的中位变化值（MiB），包含战斗状态及派生数据，不等同于快照独占内存。历史最多保留 3600 份状态，短场景只生成相应数量。

| 场景 | Tick | 最新均值 | 最新 P95 | 历史均值 | 历史 P95 | 历史堆增量 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| normal-9 | 2100 | 0.124 | 0.252 | 0.110 | 0.224 | 10.8 |
| normal-18 | 2100 | 0.246 | 0.453 | 0.238 | 0.433 | 19.9 |
| extreme-9 | 2100 | 0.762 | 1.800 | 0.748 | 1.860 | 59.0 |
| extreme-18 | 2100 | 2.354 | 6.012 | 2.369 | 5.854 | 118.7 |
| move-30 | 600 | 0.100 | 0.147 | 0.103 | 0.143 | 3.8 |
| move-100 | 600 | 0.549 | 0.760 | 0.545 | 0.650 | 14.1 |
| move-300 | 600 | 3.982 | 4.711 | 4.000 | 4.807 | 44.0 |
| effects-30 | 300 | 0.206 | 0.303 | 0.249 | 0.435 | 4.8 |
| effects-100 | 300 | 1.802 | 2.182 | 1.957 | 2.665 | 18.1 |
| effects-300 | 300 | 17.912 | 19.471 | 18.226 | 19.936 | 52.6 |

## 负载验收

独立的非计时重放得到以下峰值和事件数量。所有综合战斗的 9／18 名干员均存活至最终 Tick；极限场景的敌人一直保持可选中，并持续交战至最后一个 Tick。常规场景的最后一批敌人也在测量期间完成结算。

| 场景 | 峰值 Unit | 峰值 Effect | DAMAGE 事件 |
| --- | ---: | ---: | ---: |
| normal-9 | 14 | 10 | 92 |
| normal-18 | 27 | 22 | 183 |
| extreme-9 | 49 | 295 | 7706 |
| extreme-18 | 98 | 596 | 15773 |
| move-30 | 30 | 0 | 0 |
| move-100 | 100 | 0 | 0 |
| move-300 | 300 | 0 | 0 |
| effects-30 | 30 | 60 | 600 |
| effects-100 | 100 | 200 | 2000 |
| effects-300 | 300 | 600 | 6000 |

两种历史模式十个场景的逐 Tick 可观察摘要全部一致。后续只改变存储与计算实现时，可重放同一场景并比较如下摘要；此摘要不覆盖全部私有状态，仍须运行机制回归测试。

```text
normal-9:    ee68cfcace1f770954fab10a6b44003bf3061391b87278ec0f26c97d6c5f5bd4
normal-18:   e1e769f7c221b40d2b99ebb807daac5d1f577d636adfc566ac6221515c9c3e78
extreme-9:   29c13a1c46d830631b15daf89e3248dc2e33b1cf31fa24aed0c8e929c1d0fea7
extreme-18:  9ebb78b71e55b44246f7dbde9d6b0ebb204cdcbeb057ac81d6a82c1aeb0b67d4
move-30:     9abcc4757c603234d83ba37c0578b3f40e418a8d2cc4ae38ca9d4414b1f70ec3
move-100:    4f89ef39e49ca25a5e5675a0854b9dec595d3fa82fb7ea9337a1162ef6bded9f
move-300:    511989591372d69ea664df6a984205ae9d761423ae0f79824a7b1c49b874bad4
effects-30:  4a6cb426611e5bf3c915ac3de750a1f6d773c56b5ca8202330902d42b9fb591c
effects-100: 6b28ed9169caa285a1d1ff8d9510621d86fb9739f49496d08b7321f565ed922c
effects-300: bc37625c43a8cfbb45cdf9f93cff85a81c567512888de26d80ed9b979acc18d6
```

## 初次 CPU profile

用 `--profile` 分别采样 `extreme-18` 和 `effects-300` 的默认完整仿真循环。下列为 V8 采样中归属该函数自身的时间比例，包含 JIT 采样归属的局限，不等于领域累计调用耗时。

| 18 人极限战热点 | 比例 | 300 宿主 Effect 压力热点 | 比例 |
| --- | ---: | --- | ---: |
| Lifetime.drain | 11.8% | Store.replace | 79.1% |
| Query.filter | 7.9% | GC | 4.1% |
| Store.replace | 7.2% | Lifetime.drain | 3.8% |
| Targeting.inRange（Hitbox 相交） | 5.6% | Lifetime.request | 1.8% |
| GC | 5.0% | Battlefield.applyChanges | 1.6% |
| Lifetime.request | 4.9% | Lifetime.register | 1.1% |
| Lifetime.register | 4.9% | Store.add | 1.0% |

初步结论：当前普通规模并非紧迫的实时仿真瓶颈，但移动和大量 DURATION Effect 的扩展性存在明确成本，历史保留也有可测的内存影响。Effect 压力中 Store 替换的成本已有直接采样证据；综合极限战的 Lifetime 开销也比单看属性聚合更突出。后续优先评估持久化 Store、按宿主 Effect 索引和 Lifetime 的反复扫描，再依据相同基准选择其他优化。
