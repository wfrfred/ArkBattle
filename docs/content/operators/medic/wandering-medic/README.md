# 行医（Wandering Medic）

## 分支特性与一级模组

- 基础（`wandermedic`）：同次治疗同时承担 HP 与 EP 恢复，EP 基数为攻击力×0.5，满血但缺 EP 的合格友方亦可入选（已实现；`char_4041_chnut` 的 `ep_heal_ratio`）。EP 不是按本次实际 HP 恢复量派生。
- **WDM-X**：EP 比例增至0.6，已实现褐果和哈洛德（`uniequip_002_chnut` / `uniequip_002_harold`）；桑葚另有同值隐藏天赋 `10`，实际附件顺序不同。
- **WDM-Y**：治疗范围存在累计元素损伤的友军时攻速+8，保留基础 EP 比例（待支持，`uniequip_003_agoat2` 的 `attack_speed` / `ep_heal_ratio`）；具体范围、候选资格与刷新时点待核。

## 共享程序与边界

- [targeting.ts](../../../../../src/content/operators/medic/wandering-medic/targeting.ts) 的 `targets` 取 HP／EP 合法需求并集、限定 DEFAULT 与指定范围，EP 候选亦排除禁疗。普通以血比优先、有效 EP 绝对剩余量其次，部分技能反转主次，平手按 Ref ID 升序；元素爆发恢复视为 EP 满，非 Elemental 视为无穷，不能回复 EP 不妨碍有 HP 需求的目标。
- [healing.ts](../../../../../src/content/operators/medic/wandering-medic/healing.ts) 的 `receive` 对当前接收者分别提交 HP、EP 请求，EP 独立使用攻击力×分支比例×本次倍率；两笔之间重读接收者及来源，来源缺失使用发射样本。当前两名接入者用 HP 后 EP 路径；桑葚特性附件实为 EP 先于 HP，不应强行复用现有顺序。见 [Case 29 §4](../../../../research/cases/29-hp-and-ep-healing-settlement.md#4-普通医师与行医的真实配置)、[Case 33 §5.3](../../../../research/cases/33-targeting-and-targetable-pipeline.md#53-混合-hpep-治疗)。
- [attack.ts](../../../../../src/content/operators/medic/wandering-medic/attack.ts) 的 `createHeal` 共享普通单弹治疗行动（攻击时钟、联合选敌、面向、发射时 ATK 快照），接入褐果普通及哈洛德普通/S2；`launcher` 复用当前两名干员的 HP 后 EP 弹道接收程序、7 格/s 弹速及 10s 寿命。角色自主声明弹道 ID、时序、目标主次、特殊技能倍率或附件；褐果 S2 的同槽连续状态机及三弹选择仍由个体维护。
- 分支共享目标主次、回复比例与两类资源结算。接入其他绑定时需核对 HP／EP 顺序，WDM-Y 的条件攻速与伤势筛选也属于分支扩展，不与个体天赋混用。

## 已接入干员

- [褐果](chestnut.md) · [哈洛德](harold.md)

## 分支验收

- L3 [行医](../../../../../test/content/operators/medic/wandering-medic/wandering-medic.test.js)：HP／EP 联合候选、有效 EP 与不同排序主次；具体回复、天赋和技能见个人验收，WDM-Y 无验收。
