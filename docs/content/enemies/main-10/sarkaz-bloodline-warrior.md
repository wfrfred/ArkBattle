# 萨卡兹子裔战士、萨卡兹子裔战士组长

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/main-10/sarkaz-bloodline-warrior/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-10/sarkaz-bloodline-warrior/unit.ts)支持卫戍协议 `V3_1_1` 非教学模式的 [`enemy_1222_dpvt`](../../../research/evidence/enemy-e5-b-20261211/tables.json#L489)、[`enemy_1222_dpvt_2`](../../../research/evidence/enemy-e5-b-20261211/tables.json#L517)，等级 0，步行。随同级集恨者或责罚者入场，候选抽选与投放归模式层。

## 战斗行为

[战士与组长](../../../research/evidence/enemy-e5-b-20261211/config.json#L14870)只对阻挡者进行物理近战，Attack 原长 75 帧，第 35 帧出手。取原生 26-11-27 的实际映射，按 30 帧每秒、动画缩放上限 1 结算。

[Holder 1060](../../../research/evidence/enemy-e5-b-20261211/config.json#L26452) 在真实死亡时触发[死亡派生](../../../../packages/battle/src/content/enemies/mechanics/bloodline/spawn.ts)。普通型延迟 1 秒生成大君之触，组长生成仁慈之触。沉默无法阻止，抵达出口或脚本移除不触发。移除回调同步查询[地穴坠落状态](../../../../packages/battle/src/content/terrain/controller.ts)，坠落死亡不触发派生。子体在死亡位置附近出生，偏移半宽 0.1，继承原路线进度，独立登记波次等待与自身漏怪扣血。

## 大君造物

[共用子体](../../../../packages/battle/src/content/enemies/mechanics/bloodline/bloodsucker.ts)按[自身等级 0 原表](../../../research/evidence/enemy-e5-b-20261211/tables.json#L352)构造。大君之触 `enemy_1220_dzoms` 和仁慈之触 `enemy_1220_dzoms_2` 的 Attack 原长 28 帧，第 12 帧出手。大君之赐 `enemy_1221_dzomg` 和慷慨之赐 `enemy_1221_dzomg_2` 原长 48 帧，第 21 帧出手。四型均为体积 1 的步行单位，只对阻挡者造成物理近战伤害。自身携带 `enemy_bloodsucker_mark`，可供[集恨者](sarkaz-bloodline-hatred.md)与[补给车](sarkaz-supply-cart.md)识别。

[Holder 119](../../../research/evidence/enemy-e5-c-20261211/config.json#L23446) 让物理、法术受伤量乘 0.1，真实伤害照常结算。[Holder 1059](../../../research/evidence/enemy-e5-b-20261211/config.json#L26347) 在[实际取得阻挡关系后](../../../research/cases/22-block-positioning-and-interruption.md#大君之触与大君之赐的阻挡增容)给阻挡者增加 1 个阻挡位。四型合计最多 6 层有效，超额层保留，解除关系只撤一层。阻挡位已满时，造物不能预支自己的增容。

[玩法回归](../../../../packages/battle/test/content/enemies/main-10/sarkaz-bloodline-warrior.test.js)
