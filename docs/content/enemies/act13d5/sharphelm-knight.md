# 锋盔骑士团学徒、“左手”泰特斯·白杨

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act13d5/sharphelm-knight/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act13d5/sharphelm-knight/unit.ts)支持卫戍协议 `V3_1_1` 非教学模式的 [`enemy_1104_lfkght`](../../../research/evidence/enemy-e5-a-20261211/tables.json#L4389)、[`enemy_1104_lfkght_3`](../../../research/evidence/enemy-e5-a-20261211/tables.json#L4613)，等级 0，步行入场。白杨是队长配置，学徒为随军，队长权重为零。验证按 ID 构造和入场，投放归模式层。

## 战斗行为

[首次致命](../../../research/cases/113-enemy-rebirth-typed-count-shields-and-inheritance.md)时原实例保留 1 HP，解除阻挡、清除非耐久效果并中断行动。5 秒内无敌、禁挡、免疫位移，停止移动和攻击。最后 1 秒按[当前生命上限逐帧插值](../../../research/cases/11-damage-apply-and-hp-application.md#L120)至 20%，期间额外增加的生命也会在下一帧调回插值目标。复生结束后技能从初始冷却重新计时。两型只有一个有效模式，忽略越界的 mode 1。第二次致命正常死亡。

[普攻与技能](../../../../packages/battle/src/content/enemies/act13d5/sharphelm-knight/action.ts)分别使用 Attack（60 帧，第 29 帧，缩放上限 1）和 Skill_1（45 帧，第 12 帧）。普攻在半径 1.3 内对地，按仇恨单选，直接造成法术伤害。AtkDesWeaken 优先于普攻，沉默时无法启动。释放前[重新选取](../../../research/cases/33-targeting-and-targetable-pipeline.md#L319)全图空地中攻击力最高且没有任何来源同名弱化的敌对目标，最终攻击乘 0.5，持续 25 秒。学徒和白杨初始及结束后冷却分别为 25 和 10 秒。

[同体复生](../../../../packages/battle/src/content/enemies/mechanics/rebirth.ts) · [玩法回归](../../../../packages/battle/test/content/enemies/act13d5/sharphelm-knight.test.js)
