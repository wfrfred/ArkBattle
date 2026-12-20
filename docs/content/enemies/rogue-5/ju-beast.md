# 矩兽

[敌人索引](../README.md) · [参数](../../../../packages/battle/src/content/enemies/rogue-5/ju-beast/parameters.ts) · [装配](../../../../packages/battle/src/content/enemies/rogue-5/ju-beast/unit.ts) · [场景](../../../../packages/battle/test/content/enemies/rogue-5/ju-beast.test.js)

`enemy_2124_dyjsfg`。使用[敌人表](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/enemydata/enemy_database.json)的当前等级及关卡覆写。[原关样本](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/roguelike/ro5/level_rogue5_b-7.json)取波次、片段、动作 0/0/1。仅接入矩兽本体。

## 战斗契约

- 地面步行，初始占 3 个阻挡位。没有普通攻击。按项目的传送免疫归一化方案同时免疫黍的挂标和通用传送。
- 明力每 0.1 秒检查一次。按[移动语义](../../../research/cases/15-locomotion-native-semantics.md)，未自主移动且未失衡时减免 35% 物理、法术伤害，其余时候减免 90%。状态时长系数为 0.2，与普通抵抗乘算，独立于普通抵抗的获得通知。
- 尚同每 2.5 秒造成一次 100% 攻击力的物理伤害。每次新受阻另行强制发动 CombatAoe，清震颤、中断当前动作、忽略技能冷却，持续受阻不重放。动作 45 帧，按第 18 帧的攻击事件挂载独立的 0.5 秒延时，随后造成 200% 攻击力的物理伤害。两者各自在伤害时按 1.6 格中心距离取目标，忽略迷彩，使用 NONE 途径。
- 非命按首次生命比例不高于一半触发，攻击力增加 50%，最终移速翻倍，额外占 1 个阻挡位。已有阻挡关系由容量结算处理，回血不撤销。
- 兼爱在退场时记录攻击力，对当时在场的敌我双方逐个施加可清洗的非耐久效果。0.75 秒后先强制击倒敌方，排除后兽、装置和召唤物，再对我方有职业的干员和召唤物造成 200% 攻击力的无来源物理伤害。延时内新入场者不追补，清洗只解除对应宿主的效果。

## 依据与边界

[Prefab](../../../research/evidence/enemy-e1-a-20261211/prefabs.json) 见 Huge、Trample、CombatAoe、BlockedToggleChecker、Overload、OutOfControll。原生根节点占用 3，Overload 的 HpRatioToggleChecker 使用包含上界的比较。[Holder](../../../research/evidence/enemy-e1-a-20261211/holder.json) 对应 8455、8429、8425、8453、8430、8452、8451、8450。目标资格、倍率分区和强制发动规则另见 [PRTS 矩兽](https://prts.wiki/w/矩兽)。

按 [BuffToOwner 事件时点](../../../research/cases/108-ambusher-mizuki-postfilter-and-loss.md)解释事件 4，受阻伤害的具体命中帧仍缺实机对照。出生演出、闪现过程和消失期间的计时相位没有独立还原。
