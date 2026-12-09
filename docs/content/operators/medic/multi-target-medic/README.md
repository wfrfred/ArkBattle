# 群愈师（Multi-target Medic）

## 分支特性与一级模组

- 基础（`ringhealer`）：一次普通治疗选取至多三名需要治疗的友方，分别按治疗倍率结算（已实现；`char_181_flower` 的 trait）。
- **RIN-X**：增加治疗射程，一级隐藏天赋 `10` 覆写 `rangeId=y-3`；已实现瑰盐，夜莺、白面鸮、微风使用相同范围参数（`uniequip_002_rosesa` / `uniequip_002_cgbird`）。
- **RIN-Y**：普通治疗上限增至四名（待支持，`uniequip_002_flower` 的隐藏 `attack@max_target=4`；夜莺 `uniequip_003_cgbird` 的隐藏键 `10_root` 还配置 `skill@max_target=4`）。此属分支名额扩展，具体技能是否继承及其选择绑定按实际角色核实。

## 共享程序与边界

- [action.ts](../../../../../src/content/operators/medic/multi-target-medic/action.ts) 的 `targets` 和 `behavior` 选择当前 Range 内可受疗的缺血 DEFAULT 地空友方，血比低者优先、普通仇恨破平；锁定至多三名，按顺序读取当前来源、执行与接收资格直接治疗，不补选失效目标。
- RIN-X 由参数解析和标准 Range 装配表达，不在治疗程序叠加另一范围；目前名额固定三名，接入 RIN-Y 时应将其作为分支配置，与直接／替代治疗倍率、具体技能目标上限分别处理。
- 瑰盐天赋的接收侧增益、S2 伤害延期及行动时序皆为个体机制，不是群愈共同特性。

## 已接入干员

- [瑰盐](rose-salt.md)

## 分支验收

- L3 [群愈师](../../../../../test/content/operators/medic/multi-target-medic/multi-target-medic.test.js)：最多三名伤员及选择顺序；RIN-X 与个体行为另见瑰盐验收，RIN-Y 尚无实现或验收。
