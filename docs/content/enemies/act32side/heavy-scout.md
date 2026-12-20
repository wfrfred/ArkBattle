# 重装侦察兵

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act32side/heavy-scout/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act32side/heavy-scout/unit.ts)支持卫戍协议 V3_1_1 非教学配置的 `enemy_1402_tgshd_2`。[特殊敌人表](../../../research/evidence/enemy-e5-c-20261211/tables.json#L5315)将其列为 `enemy_1006_shield_3` 的精英随队成员，未验证动态投放。

## 关键机制与依据

[暴露](../../../../packages/battle/src/content/enemies/act32side/heavy-scout/talent.ts)按 [Holder 2556](../../../research/evidence/enemy-e5-c-20261211/config.json#L24307) 在伤害接收阶段检查来源。只选择仍可受选的敌对 DEFAULT 单位，不限空地，无来源时不回退到击杀归属。被沉默时暂停施加，解除后恢复。致死伤害也能触发，生命流失和已取消的伤害不触发。

命中后给来源分别施加暴露标记和[普通脆弱](../../../../packages/battle/src/core/effects/damage.ts)，均按[黑板](../../../research/evidence/enemy-e5-c-20261211/tables.json#L3685)持续 5 秒。物理、法术和真实伤害提高 20%，脆弱按标准组竞争。已施加的效果不会因侦察兵沉默或离场提前结束。见[来源、沉默与致死受击回归](../../../../packages/battle/test/content/enemies/act32side/heavy-scout.test.js)。

[Default 的 Combat](../../../research/evidence/enemy-e5-c-20261211/config.json#L17344) 按[普通步行近战](../README.md#普通步行)攻击阻挡者，造成单体物理伤害。客户端 26-11-27 的 Attack 动画原长 45 帧，第 22 帧触发 OnAttack，映射速度 1，缩放上限 1。

## 取舍与未核实项

本模式未见封阻物参与选敌。保留暴露标记供相关机制识别，不额外赋予破隐能力。
