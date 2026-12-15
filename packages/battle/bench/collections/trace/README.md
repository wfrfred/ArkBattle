# 真实集合操作轨迹

从当前 Core 录制实际操作，再按集合职责独立重放候选；可以和基线作对照。录制不是 CPU 性能测量；不用带 instrumentation 的墙钟时间评价 Core。工具只在本地 Node 进程中对编译后模块的装配点和集合接口做插桩，不改写 `packages/battle/src/` 或 `packages/battle/dist/` 文件，也不参与生产构建。插桩清单对应当前源码的集合布局，未匹配则明确报错；早先录制的 baseline 轨迹仍可用于重放。

初次完整录制的分布与重放结果见[实战集合操作分布](../../../../../docs/performance/collections-trace.md)。

## 范围

- Unit、Lifetime：现有持久化 Map 的业务访问和不可变写入边界。
- Occupancy、EffectHost：原生 Map 的业务访问及显式复制边界。EffectHost 是 Effect 领域的宿主索引，索引值（有序 Ref 数组）作为不透明值记录；数组内部访问不在 Map 重放范围内，按索引取得实例的读取记录在 Effect Store 中。
- Effect、Projectile、Action、Card：现有 Store 的公共操作。Card 顺带记录，不与 Action 等小集合合并统计。
- 记录初始构造，以便完整重建初始版本；`START` 之后才是战斗计时段。外部命令选择、状态摘要等基准驱动查询不计入 Core 轨迹。
- 对象键与值记录不透明身份 token。相同公开 ID 的不同 Ref 仍是不同键。Occupancy 的数字坐标键、EffectHost 的 null 无宿主键在重放时保持原始类型。

Core 的 `new Map(old)` 复制存储是实现开销而非业务迭代。录制单独保存 `CLONE`，原生 Map 重放按每次真实复制执行，后续同一草稿上的写入直接修改副本；持久化候选可以直接共享旧版本，并逐项产生新版本。这样不会把历史 baseline 的底层复制再作为候选必须执行的全量扫描。生产持久化 Unit、Lifetime 的轨迹不再记录旧的复制边界，逐项返回新根的写入沿用 `store` 模式；重放该新轨迹中的原生 Map 候选时按每次不可变写复制，而不是复原历史 baseline 的原生草稿批量复制流程。完整旧 baseline 已有轨迹仍兼容。

## 轨迹格式

磁盘使用 JSON Lines 的短数组，避免键名在高频录制时重复。保留原始事件次序；所有 version、iterator ID 均为本次轨迹内部的不透明 ID。

| 操作 | 字段（不含第一个操作名） |
| --- | --- |
| `CREATE` | kind, version, size |
| `CLONE` | kind, from, to, size |
| `GET` | kind, version, keyToken, resultToken（0 表示不存在） |
| `HAS` | kind, version, keyToken, result |
| `SIZE` | kind, version, size |
| `SET` | kind, from, to, keyToken, valueToken, store 或 draft |
| `DELETE` | kind, from, to, keyToken, store 或 draft |
| `OPEN` | kind, version, iteratorId, keys/values/entries, size |
| `NEXT` | kind, iteratorId, 实际产出数, 是否耗尽, 产出摘要 |
| `BREAK` | kind, iteratorId |
| `KEY` | token, 原始数字、字符串或 null 键 |
| `START` / `TICK` | tick |

迭代器在开始消费时绑定集合版本。连续且无其他操作穿插的 `next()` 可以压缩为一条 `NEXT`；遇到任意其他集合操作就断开压缩。`find`、`some` 的早停只记录实际读取元素，最后 `done` 检查及早停也独立表达。因此不能只将全量 `ITERATE(version,count)` 追加在一次查询的前面或后面，否则会丢失迭代期间的同步重入顺序。

## 运行

录制工具使用 Node 24 的模块加载钩子。

以下命令从仓库根目录运行。npm 脚本在 `packages/battle/` 下执行，`--out` 和 `--trace` 相对于该目录解析。

```sh
npm run bench:collections:trace:check
npm run bench:collections:record -- --scenario normal-9 --out ../../.cache/perf-traces/normal-9.jsonl
npm run bench:collections:record -- --scenario extreme-18 --out ../../.cache/perf-traces/extreme-18.jsonl
npm run bench:collections:replay -- --trace ../../.cache/perf-traces/extreme-18.jsonl --kind Effect --candidates copy-map,chunk-32,radix-32,hamt-32+radix-32
npm run bench:collections:replay -- --trace ../../.cache/perf-traces/extreme-18.jsonl --kind Action --candidates copy-map,small-array
```

`--ticks` 可缩短录制；轨迹及旁边的 summary JSON 放在 Git 忽略的仓库根目录下的 `.cache/`，只提交工具和汇总。录制的战斗行为摘要与初始 benchmark 相比必须一致。重放预解析数据、验证读取和遍历内容；计时只执行该集合族的轨迹，保留它所需的旧版本和中间迭代器。逻辑上无后续使用的版本允许释放，因此重放不是完整 BattleState 历史内存测试。最终仍以整局基准验收候选的收益与语义。
