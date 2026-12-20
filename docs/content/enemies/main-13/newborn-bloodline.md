# 新生血裔

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/main-13/newborn-bloodline/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-13/newborn-bloodline/unit.ts)支持卫戍协议 `V3_1_1` 非教学模式的 [`enemy_1360_dfello`](../../../research/evidence/enemy-e5-c-20261211/tables.json#L324)，等级 0，步行。随寄生者入场，候选抽选与投放归模式层。

## 战斗行为

[接战](../../../research/evidence/enemy-e5-c-20261211/config.json#L5824)对阻挡者造成法术近战伤害，Combat 原长 30 帧，第 12 帧出手，缩放上限 1。另一个 Attack 只对巫术炸弹标记目标生效，本模式未见该目标，不向普通单位开放。

[Holder 2983](../../../research/evidence/enemy-e5-c-20261211/config.json#L24720) 在计算威力时读取目标当前实际阻挡的单位数 n，威力乘以 1 + 0.2 × n。[吸血](../../../research/evidence/enemy-e5-c-20261211/config.json#L23721)在伤害施加后按受伤结算量的 2.2 倍治疗自己。目标剩余生命不足时，溢出的伤害仍参与计算。

## 血珀

[非坠落死亡](../../../research/evidence/enemy-e5-c-20261211/config.json#L24773)时立即沿原路线生成一只[血珀](../../../research/evidence/enemy-e5-c-20261211/tables.json#L528) `enemy_1367_dseed`，骸骨卫士长使用同一配方生成两只。各自在死亡位置附近偏移半宽 0.1，按自身资料登记波次等待与漏怪扣血。

[血珀本体](../../../../packages/battle/src/content/enemies/mechanics/bloodline/amber.ts)无攻击，缺少近战能力，[不参与普通阻挡](../../../research/cases/110-bounty-boss-protection-phase-and-movement.md#L15)，嘲讽等级 −2，自缚且免疫失衡，保留原表控制免疫。[Holder 2986](../../../research/evidence/enemy-e5-c-20261211/config.json#L24867) 每秒损失当前生命上限的 10%，不触发受击回技。本模式未见唤血祭坛，不构造暂停失血、祭坛标记结束处决或异地重生的外部事件。

[玩法回归](../../../../packages/battle/test/content/enemies/main-13/newborn-bloodline.test.js)
