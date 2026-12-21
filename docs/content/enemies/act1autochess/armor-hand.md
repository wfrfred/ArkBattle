# “斩胄之剑”与“破胄之锤”

[参数](../../../../packages/battle/src/content/enemies/act1autochess/armor-hand/parameters.ts)支持剑 [`enemy_9014_acstma`](../../../research/evidence/enemy-e1-a-20261211/configuration.json#L3711) 和锤 [`enemy_9015_acstmb`](../../../research/evidence/enemy-e1-a-20261211/configuration.json#L3953)。[回归](../../../../packages/battle/test/content/enemies/act1autochess/armor-hand.test.js)分别编译 [h08_01](../../../research/evidence/enemy-e1-a-20261211/configuration.json#L14983) 与 [h08_01_s](../../../research/evidence/enemy-e1-a-20261211/configuration.json#L16040) 的实际出生动作和四个手部分支。均为等级 0，无覆写。h07_01 两版均无双手。

## 停靠、发射与回港

[本体](../../../../packages/battle/src/content/enemies/act1autochess/armor-hand/unit.ts)的 `handPhase` 区分初生停靠 `DOCKED`、出击含击落 `LAUNCHED`、新实例回港 `RETURNED`。常驻禁挡、失衡免疫、嘲讽加一。停靠和回港时自缚、无敌，入场动作分别占用 133、35 Tick。

- 有全场可选普通对手即可挥击，出手时取半径 1.6 内所有可选地面普通目标。两者原动画均为 43 帧。[剑](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L24707)第 24 帧造成 100% 物伤，基础周期 6 秒，无拉伸上限，实际起手后 101 Tick 命中。[锤](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L21461)第 26 帧造成 150% 物伤，基础周期 8 秒，拉伸上限 1。
- [出击](../../../research/evidence/enemy-e1-a-20261211/holder.json#L573)首冷却剑 25 秒、锤 55 秒，周期 80 秒，有可选干员才启动。`Launch` 起手后 41 Tick 卸下保护并闪现到左手（剑）或右手（锤）的 `*_hand_blink` 起点。按 [FindCharacter](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L11987) 重新选最低攻击力的普通对手，忽略通常禁选，同分按仇恨，锁定所在格。`Launch_End` 占 22 Tick，起手后 63 Tick 才移动或结算同格抵达。
- [抵达](../../../research/evidence/enemy-e1-a-20261211/holder.json#L1002)时对目标格及周围八格施加 10 秒晕眩和 10 秒持续伤害。立即首击，此后每秒一次，共十次无源 200 物伤，旧手正常走出口。

## 传伤与击落

[剑](../../../research/evidence/enemy-e1-a-20261211/holder.json#L491)与[锤](../../../research/evidence/enemy-e1-a-20261211/holder.json#L1236)按接收时未取消的伤害值向同阵营首领 `enemy_9013_acstmk_2` 传递等量无源真实流失。飞行时也传，过量伤害不截断。流失及生命调整不传、不计次。第 15 笔伤害提交后落地停飞，后续受伤乘 1.3。[外层击落](../../../research/evidence/enemy-e1-a-20261211/holder.json#L1054)上限 20 秒，[内层晕眩](../../../research/evidence/enemy-e1-a-20261211/holder.json#L1981)结束时清掉外层。按现有免疫规则，内层控制受抑制，期限仍推进，通常 10 秒即返回。击落时死亡不返场。

[返场](../../../research/evidence/enemy-e1-a-20261211/holder.json#L962)用对应 `*_hand_origin` 的路线与等待规则，覆盖妖怪模板，生成同 ID、朝右的新飞行单位，复制绝对生命。击落结束后旧手自杀。分支不增加统计，出口不扣生命。

同优先级按常驻传伤先于击落增伤处理，100 点传 100、手扣 130。原生同级顺序、切换帧和回港冷却未实机确认。当前回港重用首冷却，闪现前失去全部目标则留在原位。
