# 萨卡兹枯朽战车与尖端战车

[参数](../../../../packages/battle/src/content/enemies/main-11/sarkaz-withered-tank/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/main-11/sarkaz-withered-tank/unit.ts)支持卫戍协议 V3_1_1 非教学 DOT 候选 [`enemy_1272_nhtank`、`enemy_1272_nhtank_2`](../../../research/evidence/enemy-e3-c-20261211/tables.json#L533)。普通型在 [h07_01、h07_01_s、h07_04](../../../research/evidence/enemy-e3-c-20261211/tables.json#L5286) 仅有等级 0 数据库引用，未查到直接出生。尖端型未列静态出生，11 个模式列为 inactive。投放和禁用由模式层判断。

[普攻与技能](../../../../packages/battle/src/content/enemies/main-11/sarkaz-withered-tank/action.ts)按实际模式分别绑定。受阻时 [Attack2](../../../research/evidence/enemy-e3-c-20261211/config.json#L2979) 第 11 帧对阻挡者造成两倍物伤，空闲时 Attack 第 15 帧向 2.2 内低地地面普通目标发射一倍物理弹。两者原长 30 帧，缩放上限 1，基础间隔 4.5 秒。两型均免疫沉默。

[PollutedRangedAtk](../../../research/evidence/enemy-e3-c-20261211/config.json#L1598) 在无其他行动占用时优先尝试，范围 2.2，按远程地面条件选取，初始和上限 2 技力。无目标保留余额，成功锁定支付 2，普通攻击每次释放回复 1，技能释放不回技力。按[敌人技能时序](../../../research/cases/08-action-eligibility-and-interruption.md#8-enemyskill-的触发动作与共享-sp2026-11-10)分开维护，技能没有额外冷却，结束不重置普攻时钟。

技能复用 Attack 动画，第 15 帧并发[物理弹与污染弹](../../../../packages/battle/src/content/enemies/main-11/sarkaz-withered-tank/projectile.ts)，速度均为每秒 4 格。目标失效仍投向输入位置，在途失效沿用最后位置。物理弹寿命 20 秒，污染弹不额外直接扣血。[落点](../../../research/evidence/enemy-e3-c-20261211/config.json#L20636)半径 1.7，按[同款污染](sarkaz-withered-warrior.md)覆盖地面及空中目标，低地每秒 50、其他地势 25 真实伤害。离开或区域结束清除。停留时按每秒续挂 1.1 秒附着处理，保留周期相位。原生寿命与抵达延迟均配置 10 秒，项目按发射起算寿命、抵达后最多停留 10 秒处理，飞行占时及首尾帧仍待实机核对。战车在污染持续期间离场，后续伤害仍归属战车，受者看到的 `source` 变为 `null`。见[技力、双弹、失效落点与离场归属回归](../../../../packages/battle/test/content/enemies/main-11/sarkaz-withered-tank.test.js)。
