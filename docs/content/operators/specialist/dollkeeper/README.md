# 傀儡师（Dollkeeper）

## 分支特性与一级模组

- 基础（已实现）：普通本体阻挡 2、近战单攻；本体将死亡时改为同一在场实例的替身形态，零阻挡作战 20 秒后回身。依据原表 `character_table.char_4107_vrdant`、`char_369_bena`、`char_4217_makoto` 的 `duration` 等特性键；切换范围与攻击方式随实际角色配置，并非所有替身统一普攻。
- PUM-X（已实现）：替身形式的攻击力增加 15%，本体不获得这笔切换特性加成；原表 `uniequip_002_ghost2`、`uniequip_002_kazema`（另有双月 X）的 `atk=0.15`。
- PUM-Y（待支持）：替身生命上限增加 20%（`max_hp=0.2`），见 `uniequip_002_bena`、`uniequip_003_ghost2`、`uniequip_002_vrdant` 及若叶睦、结城理 Y。非本体永久面板加成，生命上限贡献、恢复的先后及其他角色实际切换绑定待核。

## 共享程序与边界

- [trait.ts](../../../../../src/content/operators/specialist/dollkeeper/trait.ts) 的 `formHooks` 管理同一 Unit Ref／Card 的本体、入替身过渡、替身、返身过渡；`phase` 供内容选择对应行动。致死干预须在已有不死等保护不足以避免归零时发生，夹 HP 至 1；替身可真正死亡，任何阶段仍允许手撤。
- 当前以风丸实际绑定证明切换：过渡期间保护并清理普通效果、保留耐久和精确阶段保护，释放阻挡、取消旧攻击与技能，清空 SP 余额及回复时钟而不重置 EP；过渡内恢复满 HP，替身禁用技能和 SP 回复，返身再次清理、恢复及启用本体，不产生新部署或初始 SP。依据 [Case 11](../../../../research/cases/11-damage-apply-and-hp-application.md)、[Case 01](../../../../research/cases/01-buff-installation-and-parent-scope.md) 与[实际 Buff 审计](../../../../research/evidence/core-buff-audit-20261209/README.md)。
- 持续时间、范围、X 攻击贡献、入返过渡时长及可选入场输出由内容配置，本体普通近战候选可用[公共 targeting](../../../../../src/content/common/targeting.ts)，具体替身攻击由个体装配（风丸替身可选地空目标）；Y 的生命变化未实现，其他角色替身的时序、范围（含原表 `talent_override_rangeid_flag` 差异）、伤害形式与其他特性绑定应核实后再接入。
- 风丸的入替身过渡开始后第 38 Tick 的群伤及 S2 独立纸偶是个人机制；纸偶是另一个召唤物实例，不属于分支本体切换生命周期。

## 已接入干员

- [风丸](kazemaru.md)：基础、PUM-X、两技能及专属纸偶。

## 分支验收

- [dollkeeper.test.js](../../../../../test/content/operators/specialist/dollkeeper/dollkeeper.test.js)：致死拦截保持原单位与卡、耐久保留、SP 时钟回归及替身真实死亡，无独立 Y 验收。
