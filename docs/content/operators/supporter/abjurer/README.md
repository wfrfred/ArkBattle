# 护佑者（Abjurer）

## 分支特性与一级模组

- 基础（`blessing`）：普通攻击为法术伤害，技能激活后换为友方治疗，治疗基数为攻击力的75%（已实现；`char_343_tknogi` 的 `heal_scale`；遥还显式配置攻击／治疗各一名）。
- **BLS-X**：基础治疗倍率提高为1（已实现夏栎；`uniequip_002_quercu` 的 `heal_scale`）。
- **BLS-Y**：攻击和治疗的上限均为两名，保留75%治疗倍率（待支持）。淬羽赫默 `uniequip_003_slent2` 的 `attack@max_target=2` 另有隐藏天赋键10；遥／撷英调香师的 trait 同时给出 `attack@max_target`、`attack@max_target_heal`（如 `uniequip_002_haruka`），撷英调香师 `uniequip_002_flwr2` 另由隐藏 `10_root` 提供 `max_target_heal=2`；实际技能中的名单与独立倍率绑定待证。

## 共享程序与边界

- [action.ts](../../../../../src/content/operators/supporter/abjurer/action.ts)：`createNormal` 发射单目标地空法术弹，按普通仇恨；`restore` 选择范围内低血比可受疗 DEFAULT 友军（自身亦可），按给定倍率发射治疗弹，治疗使用[普通单目标追踪治疗配方](../../../common/README.md)，实际成功应用（含零恢复量）后可调用指定 `Healed` 后继。
- `select` 根据 Skill Activation 选择普通攻击或治疗行动；具体技能负责模式切换、取消与冷却处理，附加的庇护、治疗成功回技等留给个人机制，分支名称不赋予所有友方庇护。
- 当前两种模式各固定一名；BLS-Y 是攻击和治疗各自的名额变化轴，需核对其选择及技能实际配置后扩展，不先行将所有角色技能统一成一种治疗形态。

## 已接入干员

- [夏栎](quercus.md)

## 分支验收

- L3 [护佑者](../../../../../test/content/operators/supporter/abjurer/abjurer.test.js)：S1 治疗形态、特性倍率及主动停止；个体技能、天赋见夏栎验收，BLS-Y 尚无验收。
