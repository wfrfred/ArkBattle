# 完整 Core 集合候选接入实验

以最新 Core 的实际调用链和完整历史状态比较候选，而不修改 `packages/battle/src/`、`packages/battle/dist/`。与真实轨迹重放分开：重放先验证并筛选候选，完整 Core 实验再计算真实战斗耗时、GC、保留历史的堆内存增量和可观察摘要。生产已选用 Unit、Projectile 的平行数组与 Effect、Lifetime 的 Radix；[选型报告](../../../../../docs/performance/collections-selection.md)保留接入前的实验及生产验收结果。

构建 Core 后，在新 Node 进程以 `ARKBATTLE_COLLECTIONS` 指定要替换的集合族和候选 ID：

以下命令从仓库根目录运行。

```sh
npm run build --workspace arkbattle
node --test packages/battle/bench/collections/integration/integration.test.mjs
ARKBATTLE_COLLECTIONS='Unit:copy-map,Effect:small-array' \
  node --expose-gc --import ./packages/battle/bench/collections/integration/loader.mjs \
  packages/battle/bench/core/run.mjs --scenario normal-9,extreme-18 --repeats 3 --history 0 --json
ARKBATTLE_COLLECTIONS='Unit:copy-map,Effect:small-array' \
  node --expose-gc --import ./packages/battle/bench/collections/integration/loader.mjs \
  packages/battle/bench/core/run.mjs --scenario extreme-18 --repeats 3 --history 3600 --json
ARKBATTLE_COLLECTIONS='Unit:copy-map,Effect:small-array' \
  node --import ./packages/battle/bench/collections/integration/loader.mjs \
  --test --test-concurrency=4 'packages/battle/test/**/*.test.js'
```

- `Unit`、`Lifetime` 已直接使用持久化 Map；只替换初始化工厂，保留生产逐项不可变写入调用链。`copy-map` 对这两个集合表示使用原生 Map 的持久化后端，即逐次不可变写复制，已经不等同于接入前按草稿批量复制的原生基线。历史选型实验可在其对应版本与轨迹上复现。
- `Effect`、`Projectile`、`Action`、`Card` 的 `Store.empty` 定点传入候选工厂，始终使用生产 Store 的校验、无变化身份和惰性 Query。已进入生产的 `copy-map`、`small-array`、`radix-32` 直接使用生产工厂；其他实验候选补齐 `ReadonlyMap` 读取接口后使用。
- `EffectHost`、`Occupancy` 仍是原生 Map。选择非原生后端时，显式 Map 复制改为新建独立草稿包装器，共享不可变根并在草稿上逐项替换根。已发布的旧草稿不被修改；取得迭代器时绑定当前根，保留历史与分叉。Core 不在尚未发布的草稿上交错迭代与修改，因此实验包装器只承诺快照迭代语义，不模仿原生 Map 的可变实时迭代器语义。
- 未指定的集合及显式选用该集合当前生产后端的配置保留原有路径，不承担候选包装器开销。空选择不会注册加载钩子；生产完整基线也可直接运行 `packages/battle/bench/core/run.mjs`。
- 加载钩子检查每个已选择集合的编译代码构造和克隆点匹配次数，不匹配直接报错。所有变化仅作用于实验进程中的模块加载。各配置使用新进程，以避免 JIT 或键身份索引状态串扰；对接近差异需交换测试顺序重复测量。
