# 寻路者阵地破坏者

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act16side/pathfinder-breaker/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act16side/pathfinder-breaker/unit.ts)支持卫戍协议 `V3_1_1` 非教学模式的 [`enemy_1216_cansld`](../../../research/evidence/enemy-e4-b-20261211/tables.json#L2546)，等级 0，步行。可作为寻路者信使的 CRITIC 随队精英敌人。本片验证直接按 ID 构造和入场，动态抽选与投放归模式层。

## 战斗行为

[模式程序](../../../../packages/battle/src/content/enemies/mechanics/pathfinder-shot.ts)以宿主技力作弹量，无自然回复，沉默不关闭。按[模板 738](../../../research/evidence/enemy-e4-b-20261211/config.json#L35386)，入场后每 3 Tick 在未受阻且没有攻击执行时按余额开关远射。还绑定了[模板 742](../../../research/evidence/enemy-e4-b-20261211/config.json#L35555) 的[攻击前事件](../../../research/evidence/b4-deadeye-20261211/native.json#L612)，接战时也按当前技力选择射击或近战，目标固定为阻挡者。切换保留攻击周期。射击按[模板 741](../../../research/evidence/enemy-e4-b-20261211/config.json#L35521)在释放时强制扣 1 点，前摇取消不扣，已离手的弹道独立存续。

[行动](../../../../packages/battle/src/content/enemies/act16side/pathfinder-breaker/action.ts)初始和上限 2 点技力，基础周期 135 Tick。普通近战 Attack_A 原长 45 帧，第 25 帧命中。[强化射击](../../../research/evidence/enemy-e4-b-20261211/config.json#L13040)按仇恨锁定 2.5 格内一个普通地面目标，Attack_B 原长 75 帧，第 40 帧发射。两者动画缩放上限均为 1，造成攻击力 100% 的物理伤害。

[炮弹](../../../../packages/battle/src/content/enemies/act16side/pathfinder-breaker/projectile.ts)每秒 4 格，寿命 10 秒，可减速、消除。按[抵达检查](../../../research/evidence/enemy-e4-b-20261211/config.json#L33884)在落点以[边长 3 格的正方形](../../../research/evidence/enemy-e4-b-20261211/config.json#L34309)重查普通地空目标，原目标不重复受伤。命中取当前攻击力，来源离场则回退发射快照。目标消失后按最后追踪位置结算。原生抛物线在项目中按二维追踪处理。

[模板 739](../../../research/evidence/enemy-e4-b-20261211/README.md#L10)对 `TAG_TRAP_WPNSTS` 另有 3000 法伤。当前模式未见对应冰淇淋机，未向普通装置扩展此效果或模拟补给。

[玩法回归](../../../../packages/battle/test/content/enemies/act16side/pathfinder-breaker.test.js)
