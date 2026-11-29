# 完整 Core 集合候选接入实验

以最新 Core 的实际调用链和完整历史状态比较候选，而不修改 `src/`、`dist/` 或提前决定生产集合结构。与真实轨迹重放分开：重放先验证并筛选候选，完整 Core 实验再计算真实战斗耗时、GC、保留历史的堆内存增量和可观察摘要。

构建 Core 后，在新 Node 进程以 `ARKBATTLE_COLLECTIONS` 指定要替换的集合族和候选 ID：

```sh
npm run build
node --test bench/collections/integration/integration.test.mjs
ARKBATTLE_COLLECTIONS='Unit:small-array,Effect:radix-32' \
  node --expose-gc --import ./bench/collections/integration/loader.mjs \
  bench/run.mjs --scenario normal-9,extreme-18 --repeats 3 --history 0 --json
ARKBATTLE_COLLECTIONS='Unit:small-array,Effect:radix-32' \
  node --expose-gc --import ./bench/collections/integration/loader.mjs \
  bench/run.mjs --scenario extreme-18 --repeats 3 --history 3600 --json
ARKBATTLE_COLLECTIONS='Unit:small-array,Effect:radix-32' \
  node --import ./bench/collections/integration/loader.mjs \
  --test --test-concurrency=4 'test/**/*.test.js'
```

- `Unit`、`Lifetime`、`EffectHost`、`Occupancy` 的显式 Map 复制改为新建独立草稿包装器，共享不可变根并在草稿上逐项替换根。已发布的旧草稿不被修改；取得迭代器时绑定当前根，保留历史与分叉。Core 从不在尚未发布的草稿上交错迭代与修改，因此实验包装器只承诺快照迭代语义，不模仿原生 Map 的可变实时迭代器语义。
- `Effect`、`Projectile`、`Action`、`Card` 的 `Store.empty()` 定点替换为实现同一 `Store` 操作契约的候选包装器，保留重复/缺失拒绝、无变化返回同一 Store、旧版本的惰性查询。不会替换其他独立 Store 调用。测试和 Core 不依赖底层包装器 `instanceof`；实际生产接入仍应维持公开接口。
- 未指定的集合及显式 `copy-map` 保留原有 Map/Store 路径，不承担候选包装器开销。空选择不会注册加载钩子；原生完整基线也可直接运行 `bench/run.mjs`。
- 加载钩子检查每个已选择集合的编译代码构造和克隆点匹配次数，不匹配直接报错。所有变化仅作用于实验进程中的模块加载。各配置使用新进程，以避免 JIT 或键身份索引状态串扰；对接近差异需交换测试顺序重复测量。
