# 陷落雪祀

[原表](../../../research/evidence/enemy-e2-c-20261211/tables.json#L1083) `enemy_2050_smsha` 等级 0，[集成战略 rogue3_b-2](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/roguelike/ro3/level_rogue3_b-2.json)，地面步行，免疫眩晕。见[参数](../../../../packages/battle/src/content/enemies/rogue-3/fallen-snowpriest/parameters.ts)、[本体](../../../../packages/battle/src/content/enemies/rogue-3/fallen-snowpriest/unit.ts)和[玩法回归](../../../../packages/battle/test/content/enemies/rogue-3/fallen-snowpriest.test.js)。

[普攻](../../../research/evidence/enemy-e2-c-20261211/config.json#L5162) 2161387600726255168 在 3.5 格内选地空目标，[接战](../../../research/evidence/enemy-e2-c-20261211/config.json#L1014) -8188847697512634816 选阻挡者。Attack 45 帧，第 12 帧发射，缩放上限 1。[寒冷链](../../../research/evidence/enemy-e2-c-20261211/config.json#L8962) -6161570838060300651 每跳保留 85% 法术威力，各目标受 4.5 秒对我方寒冷，沿用标准冻结转换。

[ChainBuff](../../../research/evidence/enemy-e2-c-20261211/config.json#L1658) -7605620258375145920 初始和结束后冷却均 15 秒，可沉默。有目标时优先施放，[同阵营首选](../../../research/evidence/enemy-e2-c-20261211/config.json#L2731)与[后续跳跃](../../../research/evidence/enemy-e2-c-20261211/config.json#L9340) -383247143505748992 均排除施法者。首选沿用本体射程和仇恨排序。[Skill](../../../research/evidence/enemy-e2-c-20261211/config.json#L4677) 50 帧，第 14 帧发射。每段由雪祀造成攻击力 10% 的法术伤害，给予 10 秒移速 +100%、攻速 +100。倍率按原表及 [PRTS](https://prts.wiki/w/陷落雪祀)，未单独核实首段覆盖链组件静态值的读取路径。

攻击轮失手时，两种链弹的直接伤害均受[失手判定](../../../architecture/resource.md)约束。普攻的[寒冷附件](../../../research/evidence/enemy-e2-c-20261211/config.json#L5246)读取[数据库](../../../../assets/arknights-game-data/zh_CN/gamedata/buff_table.json#L1377)，失手不施加寒冷。[馈赠附件](../../../research/evidence/enemy-e2-c-20261211/config.json#L4771)使用自身配置，失手仍加速。

两种弹道均为每秒 15 格、寿命 10 秒。行动等待弹道结束，中断清弹。按[抵达时选链](../../../research/evidence/chain-targeting-20261208/README.md)从弹道位置起逐段在 1.6 格内找最近者，先确定含首名至多三人的名单，再结算，不回访。
