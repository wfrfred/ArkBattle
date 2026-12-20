# 妖怪、妖怪 MKII、威龙

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/initial/yokai/parameters.ts)按同名 Prefab 解析 `enemy_1005_yokai` 和 `enemy_1005_yokai_2` 的等级 0、1，以及 `enemy_1005_yokai_3` 的等级 0。三型采用[无人机转向和运动学刚体](../README.md#飞行与受选层)。威龙的战斗阶级按数据库取 ELITE。

[本体](../../../../packages/battle/src/content/enemies/initial/yokai/unit.ts)按实际能力绑定装配。基础型的 UnitMode 只绑定空接战动作，根节点的攻击组件未被引用，因此保留攻击力但没有攻击行动和停步限制。[MKII](../../../research/evidence/enemy-e3-a-20261211/config.json#L413) 和[威龙](../../../research/evidence/enemy-e3-a-20261211/config.json#L4377)各自的接战和普攻使用同一项能力，共享冷却。

## 远程身份与近战伤害

两种武装型号在半径 2 内按仇恨锁定一个普通地面或空中目标，受阻时直取阻挡者。[射击](../../../../packages/battle/src/content/enemies/initial/yokai/action.ts)无飞行时间，按攻击力 100% 直接结算物理伤害。客户端 26-11-27 的 Attack 动画均为 30 帧，第 8 帧释放，缩放上限 1。

- [单位攻击方式](../../../research/cases/36-unit-classification-and-combat-tags.md#23-守林人目标的攻击方式)取 RANGED，供守林人等判断。
- [实际伤害途径](../../../research/cases/38-damage-classification-and-permissions.md#L42)由普通 MeleeAttack 决定，取 MELEE。与 [PRTS 妖怪 MKII](https://prts.wiki/w/妖怪MKII) 及[威龙](https://prts.wiki/w/威龙)记录一致。

[验收](../../../../packages/battle/test/content/enemies/initial/yokai.test.js)以 MKII 射击空中目标区分两者。

## 已验证入口

卫戍协议 `01` 的首波首片段动作 2 产生两只基础型。`escaped_single` 和 `escaped_multi` 的动作 0 各产生五只。`h07_01_s` 显式触发 `boss_summon_enemy` 分支首阶段可产生一只。只验证该分支调用后的出兵，未接入首领行为。
