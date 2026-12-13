# 傀儡师（Dollkeeper）

## 分支特性与一级模组

- 基础（已实现）：普通本体阻挡 2、近战单攻；本体将死亡时改为同一在场实例的替身形态，零阻挡作战 20 秒后回身。依据原表 `character_table.char_4107_vrdant`、`char_369_bena`、`char_4217_makoto` 的 `duration` 等特性键；切换范围与攻击方式随实际角色配置，并非所有替身统一普攻。
- PUM-X（已实现）：替身形式的攻击力增加 15%，本体不获得这笔切换特性加成；原表 `uniequip_002_ghost2`、`uniequip_002_kazema`（另有双月 X）的 `atk=0.15`。
- PUM-Y（已实现）：替身生命上限增加 20%（`max_hp=0.2`），见 `uniequip_002_bena`、`uniequip_003_ghost2`、`uniequip_002_vrdant` 及若叶睦、结城理 Y。归溟幽灵鲨在替身完成时获得上限贡献，返身开始时解除，两次都同比调整当前 HP。其他角色实际绑定待核。

## 共享程序与边界

- [trait.ts](../../../../../src/content/operators/specialist/dollkeeper/trait.ts) 的 `formHooks` 管理同一 Unit Ref／Card 的本体、入替身过渡、替身、返身过渡；`phase` 供内容选择对应行动。`enterDoll` 只接受在场本体的主动请求，与致死路径共用过渡，不伪造损伤。致死干预须在已有不死等保护不足以避免归零时发生，夹 HP 至 1；替身可真正死亡，任何阶段仍允许手撤。
- 风丸与归溟幽灵鲨的过渡起止各清理一次普通效果，保留耐久和精确阶段保护，过渡期间无敌、同阵营不可选择（SwitchBegin 旗标 15）、禁疗，释放阻挡、取消旧攻击与技能，清空 SP 余额及回复时钟而不重置 EP；过渡内恢复满 HP，替身禁用技能和 SP 回复，返身再次清理、恢复及启用本体，不产生新部署或初始 SP。依据 [Case 11](../../../../research/cases/11-damage-apply-and-hp-application.md)、[Case 01](../../../../research/cases/01-buff-installation-and-parent-scope.md) 与[实际 Buff 审计](../../../../research/evidence/core-buff-audit-20261209/README.md)。
- 持续时间、范围、替身攻击与生命上限贡献、入返过渡时长及可选入场输出由内容配置。`onForm` 在切换完成且保护撤销后执行，供替身挂接光环和本体返身后继使用。见 [Case 103](../../../../research/cases/103-dollkeeper-specter-exchange-and-transform.md) 和[原始证据](../../../../research/evidence/b7-dollkeeper-20261211/README.md)。本体普通近战候选可用[公共 targeting](../../../../../src/content/common/targeting.ts)，具体替身攻击由个体装配（风丸替身可选地空目标）。其他角色替身的时序、范围（含原表 `talent_override_rangeid_flag` 差异）、伤害形式与其他特性绑定应核实后再接入。
- 风丸的入替身过渡开始后第 38 Tick 的群伤及 S2 独立纸偶是个人机制；纸偶是另一个召唤物实例，不属于分支本体切换生命周期。

## 已接入干员

- [风丸](kazemaru.md)：基础、PUM-X、两技能及专属纸偶。
- [归溟幽灵鲨](specter-the-unchained.md)：三技能、双天赋、PUM-X/Y 及 ISW-α 普通战斗部分。

## 分支验收

- [dollkeeper.test.js](../../../../../test/content/operators/specialist/dollkeeper/dollkeeper.test.js)：致死拦截保持原单位与卡、两次清洗、耐久保留、SP 时钟回归、替身真实死亡、满血主动切形与 Y 上限贡献的生效和撤销。
