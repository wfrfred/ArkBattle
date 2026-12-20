# 鼠王

[参数](../../../../packages/battle/src/content/enemies/act5d0/rat-king/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act5d0/rat-king/unit.ts)支持[敌人表](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/enemydata/enemy_database.json#L318105) `9a712102` 的 `enemy_1509_mousek` 等级 0、1。普通关卡入口为 [memory_christ_1](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/memory/level_memory_christ_1.json#L1742) 波／片／项 0/1/0，出兵验证随批次集成。地面步行，体积 1，命中圆半径 0.1，免疫晕眩、冻结、沉默及 Prefab 追加的沉睡。

## 护盾和血线

按 [Case 110](../../../research/cases/110-bounty-boss-protection-phase-and-movement.md) 和 [PassiveBuffAbility 9033263578420503865](../../../research/evidence/enemy-e2-a-20261211/config.json#L9410)，入场依次安装 a、b、c 三份独立额度，每份 4667／7334。仅最终法术伤害按登记顺序消耗，单笔余量可穿层。末份耗尽撤销 3000 防御。两模式普攻相同，切换是否打断在途行动未证，保留当前执行与冷却。按输出时生命比例 ≤50% 放大伤害至 1.5／1.7 倍，回血可退出。血线检查与同帧变血的先后未证。

## 行动

根 -498679660194077383，`enemy_1509_mousek.skel`，30 fps，映射速度 1。Attack（-2985277550479448775、2325905855617197369）第 41/70 帧发射法术追踪弹 6879605499046848509，速度 10、寿命 10 秒。受阻打阻挡者，否则在射程内按仇恨取地面目标。

Mark 只显示。每次技能独立从全场地面普通目标按有效生命上限稳定取极值。按 [Case 08](../../../research/cases/08-action-eligibility-and-interruption.md) 同优先级随机，异级按较大值优先，技能结束起算各自冷却。释放取目标当前位置，失效回退输入位置。两弹 AttachToTarget 均不跟随，按首个投射物 Tick 到达处理，精确首跳及失效回退坐标未实测。

- [唱沙 8565814134621103417](../../../research/evidence/enemy-e2-a-20261211/config.json#L9075) 取最高，首冷 20／10 秒，后续 15 秒。Skill_1 第 59/70 帧发射[十字弹 -8833907349136978323](../../../research/evidence/enemy-e2-a-20261211/config.json#L13034)。1×7 与 7×1 并集重查地空，忽略迷彩，交点只受一次[物理溅射](../../../research/evidence/enemy-e2-a-20261211/config.json#L15831)，威力 800／1500，不触发受击回复。
- [沙狱 9157738723975128377](../../../research/evidence/enemy-e2-a-20261211/config.json#L9651) 取最低，首冷 60／15 秒，后续 25／20 秒。Skill_2 第 20/40 帧发射[驻场弹 -6893570877527915231](../../../research/evidence/enemy-e2-a-20261211/config.json#L13107)，寿命 15 秒。SelectorHitBehaviour -1384134272887257823 每秒重查 3×3 地空，按[模板](../../../research/evidence/enemy-e2-a-20261211/config.json#L15743)造成威力 70／100 的普通法伤。每个目标首次附着起最终攻击力降低 70% 持续 15 秒，离区保留。[overrideType 2](../../../research/cases/01-buff-installation-and-parent-scope.md) 对应 UNIQUE，跨来源同组，未到期重复命中不刷新。
