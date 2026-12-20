# 寻路者信使

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act16side/pathfinder-messenger/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act16side/pathfinder-messenger/unit.ts)支持卫戍协议 `V3_1_1` 非教学模式的 [`enemy_1219_mtrbty`](../../../research/evidence/enemy-e4-b-20261211/tables.json#L2765)，等级 0，步行。可经 CRITIC 或特殊敌候选进入，狙击手和阵地破坏者由模式随队配置投放。本片验证直接按 ID 构造和入场，动态抽选与投放归模式层。

## 战斗行为

[模式程序](../../../../packages/battle/src/content/enemies/mechanics/pathfinder-shot.ts)以宿主技力作弹量，无自然回复，沉默不关闭。按[模板 738](../../../research/evidence/enemy-e4-b-20261211/config.json#L35386)，入场后每 3 Tick 在未受阻且没有攻击执行时按余额开关远射。还绑定了[模板 742](../../../research/evidence/enemy-e4-b-20261211/config.json#L35555) 的[攻击前事件](../../../research/evidence/b4-deadeye-20261211/native.json#L612)，接战时也按当前技力选择射击或近战，目标固定为阻挡者。切换保留攻击周期。射击按[模板 741](../../../research/evidence/enemy-e4-b-20261211/config.json#L35521)在释放时强制扣 1 点，前摇取消不扣，已离手的弹道独立存续。

[行动](../../../../packages/battle/src/content/enemies/act16side/pathfinder-messenger/action.ts)初始与上限 1 点技力，基础周期 81 Tick。普通近战 Attack_A 原长 40 帧，第 15 帧命中，造成攻击力 100% 的法术伤害。[强化射击](../../../research/evidence/enemy-e4-b-20261211/config.json#L14048)使用 Attack_B，原长 30 帧，第 12 帧发射，造成攻击力 150% 的法术伤害。两者动画缩放上限 1。

[选敌](../../../../packages/battle/src/content/enemies/act16side/pathfinder-messenger/targeting.ts)按[二次筛选器](../../../research/evidence/enemy-e4-b-20261211/config.json#L14319)在 2.5 格内优先选择没有 `disarmed` 标记的普通地面目标，组内按仇恨，全有标记时回退仇恨首位。[追踪弹](../../../../packages/battle/src/content/enemies/act16side/pathfinder-messenger/projectile.ts)每秒 10 格，寿命 5 秒，可减速、消除。命中按当前攻击力结算，来源离场回退发射快照。[数据库附件](../../../research/evidence/enemy-e4-b-20261211/tables.json#L8180)在伤害前同时施加普通缴械与沉默 15 秒，轮级失手跳过附件。两枚旗标共用父效果及期限，按各自免疫判定，未额外施加强制缴械或专门的禁技效果。

[模板 739](../../../research/evidence/enemy-e4-b-20261211/README.md#L10)另有仅针对 `TAG_TRAP_WPNSTS` 的 5000 法伤。当前模式未见冰淇淋机，不向其他装置转移额外伤害或虚构补给来源。

[玩法回归](../../../../packages/battle/test/content/enemies/act16side/pathfinder-messenger.test.js)
