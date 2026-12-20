# 雪怪小队

[参数](../../../../packages/battle/src/content/enemies/main-06/yeti-squadron/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-06/yeti-squadron/unit.ts)支持 `enemy_1064_snsbr` 的[等级 0、1](../../../research/evidence/enemy-e4-a-20261211/tables.json#L2752)。卫戍协议 V3_1_1 非教学 [CRITIC 池](../../../research/evidence/enemy-e4-a-20261211/tables.json#L6242)中可随 1191 两型出现。本体不处理动态抽选。

[Default 模式](../../../research/evidence/enemy-e4-a-20261211/config.json#L8634)绑定 [MeleeAttack](../../../research/evidence/enemy-e4-a-20261211/config.json#L8917) `-3646129934743842820`，按[普通步行](../README.md#普通步行)近战物理攻击阻挡者。基础周期 2 秒。客户端 26-11-27 的 Attack 原长 30 帧，第 12 帧触发，速度与缩放上限均为 1。

[被动 snsbr_t_1](../../../research/evidence/enemy-e4-a-20261211/config.json#L9675) 不受沉默抑制。[Holder 142](../../../research/evidence/enemy-e4-a-20261211/config.json#L19924) 在来源伤害公式阶段查询目标的[有效冻结](../../../../packages/battle/src/core/effects/abnormal/cold/query.ts)。仅有寒冷或冻结已被免疫压制时均无加成。生效时将原攻击倍率乘以 [atkup.atk_scale](../../../research/evidence/enemy-e4-a-20261211/tables.json#L2941) 的 1.5，再计算防御。无攻击方式限制，无需先造成实损，不清除冻结。

[公式程序](../../../../packages/battle/src/content/enemies/mechanics/frozen-attack.ts)同样供挂载此被动的[萨卡兹刀兵](../act9d0/sarkaz-swordsman.md)使用。见[两族回归](../../../../packages/battle/test/content/enemies/main-06/yeti-squadron.test.js)。
