# 萨卡兹刀兵

[参数](../../../../packages/battle/src/content/enemies/act9d0/sarkaz-swordsman/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act9d0/sarkaz-swordsman/unit.ts)支持 `enemy_1071_dftman` 等级 0。卫戍协议 V3_1_1 非教学 SPECIAL 池中可随[萨卡兹大剑组长](../../../research/evidence/enemy-e5-a-20261211/tables.json#L5832)或[萨卡兹穿刺手](../../../research/evidence/enemy-e5-a-20261211/tables.json#L5964)出现。本体不处理随队抽选。

[Default 模式](../../../research/evidence/enemy-e5-a-20261211/config.json#L4100)绑定 [MeleeAttack](../../../research/evidence/enemy-e5-a-20261211/config.json#L4179) `6512174211504482405`，按[普通步行](../README.md#普通步行)近战物理攻击阻挡者。基础周期 2.5 秒。客户端 26-11-27 的 Attack 原长 45 帧，第 23 帧触发，速度与缩放上限均为 1。

[隐藏被动](../../../research/evidence/enemy-e5-a-20261211/config.json#L4378)与[雪怪小队](../main-06/yeti-squadron.md)绑定同一个 `snsbr_t_1`。[来源公式](../../../../packages/battle/src/content/enemies/mechanics/frozen-attack.ts)在防御前检查目标有效冻结，未限制攻击方式，也不受沉默抑制。[数据库](../../../research/evidence/enemy-e5-a-20261211/tables.json#L3754)、组件及本模式均未提供 `atkup.atk_scale`，因此采用 [Holder 142](../../../research/evidence/enemy-e5-a-20261211/config.json#L15131) 的缺键默认值 1。倍率为 1 时省略公式 Hook，冻结目标也不额外增伤。见[两族回归](../../../../packages/battle/test/content/enemies/main-06/yeti-squadron.test.js)。
