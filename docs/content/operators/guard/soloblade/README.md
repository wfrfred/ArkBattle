# 武者（Soloblade）

## 分支特性与一级模组

- 基础：排除在通常友方治疗目标外，普通攻击近战单体物理输出；每笔敌方 HP 伤害输出（排除 LOSS）触发自身固定回复，在目标伤判前执行，因此闪避／抵挡不否决回复。恢复值随精英阶段变化（30／50／70）。已实现；原表 `character_table.char_337_utage` 的 `value`，见 [Case 28](../../../../research/cases/28-damage-hooks-and-event-granularity.md)。
- SBL-X：当前生命严格低于 50% 时施加 25% 标准庇护，回到门槛即取消，按同名效果竞争。已实现；`uniequip_002_helage`、`uniequip_002_noirc2` 的隐藏键 10 `hp_ratio/damage_resistance`，具体来源见[宴](utage.md)。
- SBL-Y：每次部署一次致死干预，保留在场身份并回复 30% 生命；原表 `uniequip_003_helage` 的 `hp_ratio`、`uniequip_003_zuole` 的隐藏键 10_root。未实现，致死拦截优先级、适用事件、生命恢复时点及一次机会的消费资格待核（通用生命机制见 [Case 11](../../../../research/cases/11-damage-apply-and-hp-application.md)）。

## 共享程序与边界

- [trait.ts](../../../../../src/content/operators/guard/soloblade/trait.ts) 的 `attackHealing` 安装标准 `healFree` 和来源伤害输出回复；禁疗按项目政策仅限制普通选择，不模拟为一般治疗接收免疫。
- [effect.ts](../../../../../src/content/operators/guard/soloblade/effect.ts) 的 `belowHp` 管理低血子效果，[module.ts](../../../../../src/content/operators/guard/soloblade/module.ts) 的 `lowHpShelter` 组合标准庇护；项目每 Effect Tick 采样，不复刻原生 0.1s 定期判定。Y 的部署级生命干预为未来扩展轴，与低血庇护独立；个人坚忍及低血攻防增益不作为分支基础特性。

## 已接入干员

- [宴](utage.md)（X）。

## 分支验收

- [L3 · soloblade.test.js](../../../../../test/content/operators/guard/soloblade/soloblade.test.js)：伤害输出回血含被抵挡的输出、排除友方；低血庇护严格门槛及恢复后撤销。
