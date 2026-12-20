# 帝国炮火先兆者与帝国炮火中枢先兆者

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/main-08/imperial-artillery/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/main-08/imperial-artillery/unit.ts)支持[先兆者](../../../research/evidence/enemy-e3-a-20261211/tables.json#L3559) `enemy_1112_emppnt` 与[中枢先兆者](../../../research/evidence/enemy-e3-a-20261211/tables.json#L3759) `enemy_1112_emppnt_2` 的等级 0 飞行配置。两型共用攻击机制，初始移动模式为 FLY。保留重量，运动学刚体拒绝失衡。[卫戍调查](../../../research/evidence/enemy-e3-a-20261211/README.md)未见两型的静态波次出生。基础型在部分模式的 inactive 限制由模式层处理。

## 行动与选敌

[基础型](../../../research/evidence/enemy-e3-a-20261211/config.json#L11339)和[中枢型](../../../research/evidence/enemy-e3-a-20261211/config.json#L10378)的接战和普通攻击都指向同一项 [RangedAttack](../../../../packages/battle/src/content/enemies/main-08/imperial-artillery/action.ts)。受阻锁定阻挡者，否则从半径 2 内普通地空目标中按仇恨选一。攻击时停步并面向目标。两型 Attack 动画均为 35 帧，第 10 帧释放，缩放上限 1。扫描被动的[两个空模板](../../../research/evidence/enemy-e3-a-20261211/config.json#L10746)无战斗事件，攻击只需选择到目标。

[两型选择器](../../../research/evidence/enemy-e3-a-20261211/config.json#L11080)的二次条件为持有任意来源的 `mark_neutral[effect]`。客户端 26-11-27 的 #77138 在 0x180a932f2 调用 ContainsBuff，未反转结果。#77136 先将匹配者提前，再做[末轮嘲讽排序和限额](../../../research/evidence/targeting-selector-followup-20261129/README.md)。无标记者也可开火。当前卫戍范围未发现标记生产者，只实现无标记分支。后续接入实际生产者时需补齐同嘲讽下的标记优先，不按中立阵营推断标记。

## 定点炮击

[专属弹体](../../../../packages/battle/src/content/enemies/main-08/imperial-artillery/projectile.ts)在释放时记录目标当前位置、发射者攻击力和本轮命中样本。释放前目标已失效时不另选落点。释放后目标移走或发射者退场都不改变炮击。延迟 3 秒后，以落点为圆心，对半径 1.2 内碰撞的每个敌对普通地空目标各结算一次远程物理伤害。碰撞忽略迷彩，原目标没有保底。与 [PRTS](https://prts.wiki/w/帝国炮火先兆者) 的范围说明一致。

- [目的地 2](../../../research/evidence/enemy-e3-a-20261211/config.json#L10505) 走 #93841 的 0x180f9a4d1、0x180f9a501，将当前地图坐标构造成 FixedPosition。[AttachToTarget](../../../research/evidence/enemy-e3-a-20261211/config.json#L13145) 不跟随，#89790 初始化启动延迟，#89787 在延迟为正时扣时并返回。项目按释放后第 90 Tick 抵达。
- [HitBehaviour](../../../research/evidence/enemy-e3-a-20261211/config.json#L12799) 在抵达时由 #89173 的 0x180e08e31 重查[圆形碰撞范围](../../../research/evidence/enemy-e3-a-20261211/config.json#L13877)。[SimpleProjectile](../../../research/evidence/enemy-e3-a-20261211/config.json#L13769) 虽填入 maxHitNum 1，#73525 在 0x18097920c 以 hitNumType 不等于 2 才启用限额。本弹取 2，人数不限。
- [攻击配置](../../../research/evidence/enemy-e3-a-20261211/config.json#L10490)启用 useCachedAtkOnly、关闭 transferSource。#93851 在 0x180f99ef7 创建 ApplyCacheAtkDamageFromProjectile。每笔使用发射时攻击力的 100% 和受者当前防御，普通伤害来源为空。[击杀归属](../../../architecture/resource.md#L192)沿用[同配置缓存弹的证据](../../../research/evidence/projectile-source-20261212/README.md)，每笔请求建立时仅 ACTIVE 发射者记为 killer。该取舍沿用 [D12](../../../../packages/battle/src/content/operators/sniper/artilleryman/w/s3.ts)，未单独实测敌方发射者在离场过程中的击杀通知。

[验收](../../../../packages/battle/test/content/enemies/main-08/imperial-artillery.test.js)分别检查移出落点、发射者离场后的延迟范围命中，以及发射后加攻时的伤害样本和击杀归属。原生依据限普通静态路径，未核实热更新和同帧边界。
