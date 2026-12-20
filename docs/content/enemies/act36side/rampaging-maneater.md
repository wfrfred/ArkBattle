# 暴走食人花

## 吞食与再部署

[普通吞食](../../../../packages/battle/src/content/enemies/act36side/rampaging-maneater/action.ts)在 1 格内按仇恨锁定一个地面或空中的普通敌对目标，受阻时仍用同一选择器。[默认攻击](../../../research/evidence/enemy-e6-a-20261211/config.json#L2491)绑定 `MeleeAttack`（路径 ID `-3689425219331256611`），依[普通近战分类](../../../research/cases/38-damage-classification-and-permissions.md#L42)登记 MELEE。客户端 26-11-27 的 `Attack_Begin` 映射速度 1，固定 45 帧，第 24 帧释放。原目标已死亡、撤退或消失时不补选，也不进入消化。攻击力为零，实际击杀来自[吞食模板 1741](../../../research/evidence/enemy-e6-a-20261211/config.json#L30247)和[通用模板 8926、8927](../../../research/evidence/enemy-e6-a-20261211/config.json#L40916)，不走伤害公式。

[吞食效果](../../../../packages/battle/src/content/enemies/act36side/rampaging-maneater/devour.ts)附在这株食人花上，以被吞者为来源。先锁该干员部署所用的普通 UNIQUE 卡，再击杀干员。回收后仍在手牌，独立的部署限制也会挡住绕过普通冷却的部署。召唤物没有干员牌锁，非干员有 `DEVOUR_IMMU` 时免于击杀，战术点按撤退处理。

- 正常消化结束，按这张卡当时的再部署时间重新开始完整冷却。
- 首次卡牌更新前提前中断，保留回收产生的原冷却。
- 已经历更新再中断，旧冷却已失效，下一次未暂停的更新即可就绪。提前解救只移除本次监听和部署限制，不改其他来源的暂停或部署限制。依据见 [Case 114](../../../research/cases/114-enemy-devour-counted-damage-and-transfer.md#L5)。

吞食期间通过 [`card.tick`](../../../architecture/deployment.md#库存与计时) 在每次 Supply 更新后把当前冷却设为 1 Tick，暂停期间也执行。若其他效果在该监听之后把余时削减到零，并在同一 Tick 提前解救，可能提前 1 Tick 就绪。项目接受这处差异。

[释放至收招](../../../research/evidence/enemy-e6-a-20261211/config.json#L4410)自缚、免疫失衡、晕眩、浮空、冻结和睡眠。吞食命中后按[模板 1742](../../../research/evidence/enemy-e6-a-20261211/config.json#L30750)在攻击结束时转入 `Eat`，持续 20 秒，期间[另免疫恐惧](../../../research/evidence/enemy-e6-a-20261211/config.json#L8395)。按[模板 1743](../../../research/evidence/enemy-e6-a-20261211/config.json#L30844)区分正常结束和倒下。项目按 EnemySkill 的沉默配置阻止消化起手，解除后重试。行动取消按提前中断处理，`Attack_Idle` 循环和 `Attack_End` 不另延长卡牌锁。

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act36side/rampaging-maneater/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act36side/rampaging-maneater/unit.ts)支持卫戍协议 V3_1_1 非教学模式 [`enemy_10003_trwlpl_2` 等级 0](../../../research/evidence/enemy-e6-a-20261211/tables.json#L1012)。E16_5 第一轮候选，验证直接构造和入场，未见关卡静态出兵。

[初始天赋](../../../research/evidence/enemy-e6-a-20261211/config.json#L5202)和原表给出 `InitEat`、40 秒、两枚 `trap_173_slfrut`，未见触发初始消化所需的 `mode=2`。本模式未见 `TRFOOD` 装置、`enemy_trtrsl_t` 同侧食物或相应供牌入口，不生成果实、锅或派生敌人。特殊棋子、隐藏牌及其他供给策略的吞食冷却未实测，未套用普通 UNIQUE 政策。

[玩法回归](../../../../packages/battle/test/content/enemies/act36side/rampaging-maneater.test.js)
