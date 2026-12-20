# 寻路者狙击手

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act16side/pathfinder-sniper/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act16side/pathfinder-sniper/unit.ts)支持卫戍协议 `V3_1_1` 非教学模式的 [`enemy_1213_mtrsnp`](../../../research/evidence/enemy-e4-b-20261211/tables.json#L2332)，等级 0，步行。可作为寻路者信使的 CRITIC 随队普通敌人。本片验证直接按 ID 构造和入场，动态抽选与投放归模式层。

## 战斗行为

[攻击选择](../../../../packages/battle/src/content/enemies/act16side/pathfinder-sniper/action.ts)按[模板 742](../../../research/evidence/enemy-e4-b-20261211/config.json#L35555)在攻击前读宿主技力，初始与上限均为 1，无自然回复。技力充足时使用 [HeadShot](../../../research/evidence/enemy-e4-b-20261211/config.json#L12936)，受阻也用强化远射，造成攻击力 200% 的物理伤害。按[模板 741](../../../research/evidence/enemy-e4-b-20261211/config.json#L35521)在释放时[强制扣 1 点](../../../../packages/battle/src/content/enemies/mechanics/pathfinder-shot.ts)，前摇取消不扣，离手后弹体被消除不返还。模式判定不受沉默影响。

普通远射与强化远射均按仇恨选择 2 格内一个普通地面目标，Attack 原长 30 帧，第 15 帧发射。单体追踪弹每秒 10 格，寿命 5 秒，可减速、消除，抵达取当前攻击力，来源消失回退发射快照。技力为空且受阻时改用 Attack_2 近战，原长 30 帧，第 16 帧命中。普通近战和远射均造成攻击力 100% 的物理伤害，全部动画缩放上限 1。

基础周期 90 Tick。项目在 HeadShot 与普通模式切换时保留攻击周期，普通模式内阻挡切换沿用[弩手](../initial/crossbowman.md)的近战与远射独立冷却。未见本模式冰淇淋机补给入口，不自行补弹。

[玩法回归](../../../../packages/battle/test/content/enemies/act16side/pathfinder-sniper.test.js)
