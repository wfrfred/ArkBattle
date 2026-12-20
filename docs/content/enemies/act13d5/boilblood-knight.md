# 沸血骑士团精锐

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act13d5/boilblood-knight/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act13d5/boilblood-knight/unit.ts)支持卫戍协议 V3_1_1 非教学池的 `enemy_1103_wdkght_2`。[随队表](../../../research/evidence/enemy-e5-a-20261211/tables.json#L5978)将其列在 `enemy_1104_lfkght_3` 的精英随队项。

## 关键机制与依据

[全场标记](../../../../packages/battle/src/content/enemies/act13d5/boilblood-knight/rage.ts)覆盖同侧其他普通地空单位，包括之后入场的单位，忽略禁选。每名骑士独立监听。标记者真死亡时立即给来源骑士增加一层，[每层攻击 +10%、攻速 +5](../../../research/evidence/enemy-e5-a-20261211/tables.json#L4175)，上限 10 层。撤退、抵达出口和假死均不计入。

[Holder 182、183](../../../research/evidence/enemy-e5-a-20261211/config.json#L15215)在达到阈值后的下一次攻击释放前才切至 Rage。Default 的 Attack 与 Rage 的 Skill 均为对阻挡者的单体物理攻击，原长 60 帧、第 30 帧释放，缩放上限 1，因此共用攻击时钟。

## 边界

模式转换在同一实例完成，不重生、不追加伤害。随队表记录不保证实际抽选。

[玩法回归](../../../../packages/battle/test/content/enemies/act13d5/boilblood-knight.test.js)
