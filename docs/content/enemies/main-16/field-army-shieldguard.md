# 集团军中坚盾卫

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/main-16/field-army-shieldguard/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-16/field-army-shieldguard/unit.ts)支持卫戍协议 V3_1_1 非教学配置的 `enemy_10124_uashld_2`。该 ID 在[特殊敌人表](../../../research/evidence/enemy-e5-a-20261211/tables.json#L5942)中带队，未验证动态投放。

## 关键机制与依据

[原表](../../../research/evidence/enemy-e5-a-20261211/tables.json#L2779)直接给出嘲讽等级 1。步行模式取默认 WALK，阻挡体积为 1。嘲讽参与受选排序，不受沉默影响。

[Default 模式](../../../research/evidence/enemy-e5-a-20261211/config.json#L13160)有两种近战。受阻时走 [Combat](../../../research/evidence/enemy-e5-a-20261211/config.json#L13511) 的 `Attack_A`，对阻挡者造成单体物理伤害。客户端 26-11-27 动画长 51 帧，第 28 帧释放。另一项 [Attack](../../../research/evidence/enemy-e5-a-20261211/config.json#L12944) 用 `Attack_B`，长 59 帧，第 21 帧释放。两者映射速度和缩放上限均为 1。后者的[触发选择器](../../../research/evidence/enemy-e5-a-20261211/config.json#L12930)要求地面目标有 `mark_neutral[effect]`。普通干员靠近时不会触发该攻击。见[近身与接战回归](../../../../packages/battle/test/content/enemies/main-16/field-army-shieldguard.test.js)。

## 取舍与未核实项

本模式未找到旧关卡的矿工交战和指挥官标记来源，只装配接战攻击。矿工交战上限 3 不影响被阻挡体积。[物法减伤](../../../research/evidence/enemy-e5-a-20261211/config.json#L15796)要求 `enemy_uacomd_extra_power`，不常驻。
