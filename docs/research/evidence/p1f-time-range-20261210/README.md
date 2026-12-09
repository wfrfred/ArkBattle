# 迟钝时钟与范围扩展的普通消费者补核

2026-12-10，服务于 [Case39](../../cases/39-death-attribution-and-attribute-ranges.md) P1-F。当前 Steam Windows x64 客户端 DLL SHA256 `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`、metadata v29 SHA256 `b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`，与[昨日批次](../core-attribute-audit-20261209/README.md)相同。仅静态普通分支，未运行战斗或验证活跃 XLua。

- [time.json](time.json)：EnemySkill 普通冷却取宿主迟钝、Buff 期限与触发时钟共用修正后的 delta、SP 与普通 Ability 时钟使用传入 delta、迟钝 dirty 通知及选择性冷却比例接续。
- [range.json](range.json)：Range.Reset 的形状选项与初始扩展，RangeSelector 延伸更新、Unit／Entity 属性通知，PhysicsRange 方盒扩展、GridPositionRange 不扩展、CircleRange 半径扩展。原生局部坐标与项目二维前向解释不同，不复制渲染变换。PhysicsRange 真实候选由原有 [AutoLoadBoxRange 组件](../3c-mechanisms-20261209/prefabs.json) 提供：深巡模组 `udflow_equip_1_1_p1` 上 PathID `-2176219781605437608` 的 `_extendable=1`；这仅证实启用扩展配置存在，不声称已观察深巡实际获得扩展增益。已有玛露西尔 [marcil_t[checker]](../skill-audit-20261117/sp/content.json) 的 power 子效果实际登记 ID15 ADDITION；同一旧批次另含 `_extendable=0` 的 AutoLoadBoxRange 配置，不能默认所有范围都增长。本次不重复旧配置原件、不调查完整角色范围表。
- [fields-and-constants.json](fields-and-constants.json)：相关字段和直接读取的四个 float 常量（含 0.5、1、0.03、4）。方法记录保留原始地址、选定区间及指令字节；大型共享地址的非相关方法别名已过滤，不能把过滤后的名字当作完整别名清单。

迟钝模板的独立 MOVE_SPEED、ATTACK_SPEED、SLOW_DOWN multiplier 及 ID15/36 getter 沿用[昨日批次](../core-attribute-audit-20261209/README.md)。普通攻击周期刷新语义沿用 [Case07](../../cases/07-action-timing-and-animation.md#3-攻速中途变化冷却保留比例但不是全部时钟一起变速)，不重新提取攻速公式。敌人自身技能 timer 的施放暂停、结束重置沿用 [EnemySkill 原件](../enemy-skill-semantics-20261110/native/facts.md)。原生默认 ID15=0、36=1 及范围采用 [11-17 库存](../attribute-ranges-20261117/README-inventory.md)。未核动画中间事件、全部特化能力、RoundToInt 中点的本次实现、所有方盒如何由原始 rangeId 划分；本批不据空白推导额外政策。

## 复查

```sh
skill=.agents/skills/arkbattle-native-research
game="$HOME/.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights"
batch=docs/research/evidence/p1f-time-range-20261210
export UV_CACHE_DIR="$PWD/.cache/uv"
uv run --locked "$skill/scripts/replay.py" "$batch" --game "$game" --out /tmp/p1f-time-range-replay
# 显式 .pdata 续段和窗口由下脚本逐条核对指令字节。
uv run --locked "$batch/recheck.py" --game "$game"
```

历史已有的配置按链接所指批次的来源及选择器复查，不将旧资源指纹混作本轮客户端指纹。
