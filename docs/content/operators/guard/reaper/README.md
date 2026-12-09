# 收割者（Reaper）

## 分支特性与一级模组

- 基础：通常治疗选择排除本分支。普通攻击近战群体物理输出，自身合格阻挡者优先，范围内普通地面候选补入并去重，每次释放重选，不以阻挡容量限制攻击名额。已实现；原表 `character_table.char_491_humus` 及[海沫](highmore.md)能力配置。
- 私有回复按 HP 伤害输出阶段逐笔计数，不以实际扣血为准（[Case 28](../../../../research/cases/28-damage-hooks-and-event-granularity.md)）；每 0.05s 窗口以实际阻挡容量限制计数，随后第一笔可立即消费，其余间隔 0.12s 逐笔恢复 HP，项目量化 2／4 Tick。普通回复是每笔 50 HP，不是按伤害量吸血。已实现。
- REA-X：调整上述每笔固定恢复量为 60 HP，不改变目标数或窗口限制。已实现；原表 `uniequip_002_excu2`、`uniequip_002_highmo` 的特性 `value`。
- REA-Y：攻击范围内至少 2 名敌人时攻速 +12；原表 `uniequip_003_excu2` 的隐藏键 10、`uniequip_003_etlchi` 的 `cnt/attack_speed`。未接入；敌人资格、范围构造和刷新机制待核，不能将领主 Y 的实例认作此变体的证据。

## 共享程序与边界

- [attack.ts](../../../../../src/content/operators/guard/reaper/attack.ts) 的 `targets`、`slot`、`behavior`、`createAttack` 提供普通群攻行为及释放重选；首段无目标取消并清冷却，后续段无目标仅取消余段。
- [recovery.ts](../../../../../src/content/operators/guard/reaper/recovery.ts) 的 `traitHooks` 安装标准禁疗和 HP 回复，`outputRecovery`、`recoveryHooks` 提供独立计数及逐次消费，允许海沫天赋独立复用回复时钟。元素回复是个人机制，不是基础特性；Y 的范围条件待实际绑定核实。

## 已接入干员

- [海沫](highmore.md)（X，普通战斗）。

## 分支验收

- [L3 · reaper.test.js](../../../../../test/content/operators/guard/reaper/reaper.test.js)：全量群攻、按容量限制回复窗口、闪避输出仍参与计数。
