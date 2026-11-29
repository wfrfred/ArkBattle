# Core 性能基准

直接运行编译后的 ArkBattle Core 和 Content，不启动 Web、Three.js 或 Spine，不加载游戏美术。性能测试与 `npm test` 的语义验收分离。

初始测量见[性能基线](baseline.md)。

第一项算法优化见[Effect 宿主索引对照](effect-host-index.md)。

Lifetime 的双向依赖与结束顺序优化见[Lifetime 索引对照](lifetime-index.md)。

Skill、Action 资格检查、Projectile 连续写入与满阻挡短路优化见[局部优化对照](local-perf.md)。

底层集合的独立选型实验见[持久化集合](collections/README.md)。

最新候选重放与完整 Core 选型见[实战选型报告](collections/selection.md)。

```sh
git submodule update --init assets/arknights-game-data
npm run bench -- --list
npm run bench -- --scenario normal-9,extreme-9 --repeats 3 --history 0
npm run bench -- --scenario all --repeats 3 --history 3600
npm run bench:check
```

在同一台机器、相同 Node 版本、相同负载和历史保留方式下对比改动前后结果。先预热再测量，场景创建、指令生成和语义摘要不计入单 Tick 耗时。记录均值、P50/P95/P99、吞吐、自然 GC 次数及耗时、回收后的保留堆大小变化；不要将单次测得的墙钟时间设为 CI 的硬门槛。`--json` 输出细分数据，`--ticks` 可缩短试跑，`--warmup` 设置预热轮数。

历史模式只保留最近指定数量的不可变 BattleState，`0` 表示仅持有当前状态。`3600` 对应当前 Sandbox 的 120 秒记录窗口，但不依赖 Sandbox 的实现。短场景保留的状态数量低于容量；自然 GC 统计覆盖整个执行循环（包括指令生成与记录），不包含测量前后主动执行的 GC。

## 场景

| ID | 默认 Tick | 负载 |
| --- | ---: | --- |
| `normal-9` | 2100 | 9 名干员，两条路线，40 名分批出现的敌人 |
| `normal-18` | 2100 | 18 名干员，两个交战区，80 名分批出现的敌人 |
| `extreme-9` | 2100 | 单人战极限条件 |
| `extreme-18` | 2100 | 联合战极限条件 |
| `move-30/100/300` | 600 | 指定数量的单位持续移动、折返 |
| `effects-30/100/300` | 300 | 指定数量的宿主，各有两项循环到期 Effect 与周期伤害 |

综合战斗从已布阵的固定编队开战，用原始数据表解析泥岩、泡泡、艾丝黛尔、伊桑、艾雅法拉、深靛、卡达、波登可和褐果的参数；敌人采用固定测试资料中的猎狗、弩手。随机种子为 7，脚本使用 Core 自身的技能发动资格，在手动技能就绪时发出命令。联合战复用同一编队和出怪配置，各自占据独立区域。

- 参考 AUE 的固定种子整局重放，以及 Stronghold 的普通／联合战斗固定配置；使用 ArkBattle 已实现的干员、敌人和机制，而非复用外部战斗引擎。
- 常规场景使用原始属性。极限场景通过战场级 Effect 为友方增加 600 攻速（使攻击间隔达到 Core 的 600 攻速上限）和每秒 9 点自然技力恢复，仍遵守实际 Action／Skill 结算规则。
- 普通无敌会禁止索敌并拒绝伤害，不适合测试完整攻击链。极限压力使用 100 万最大生命值的敌人保持交战，伤害仍走实际结算；这是明确的测试配置，不是原生敌人的属性声明。
- 扩展性压力场景与实战规模独立：移动密集、Effect 密集分别按固定规模递增，避免以几百个空壳 Unit 冒充真实战斗。

## Profiling 与比较

独立采集一个场景的 CPU profile，只记录预热之后的仿真循环：

```sh
npm run bench -- --scenario extreme-18 --profile /tmp/arkbattle-extreme-18.cpuprofile
```

CPU profiler 会增加运行开销，其结果用于定位热点而不是与未启用 profiler 的耗时直接比较。语义摘要用于识别负载或行为变化，并不替代项目全部机制回归测试，也不是完整 BattleState 序列化格式。若摘要发生变化，先确认场景／输入或战斗语义的差异，再比较速度。
