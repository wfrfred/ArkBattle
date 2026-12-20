# 狂暴宿主组长

[参数](../../../../packages/battle/src/content/enemies/main-06/enraged-possessed-leader/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-06/enraged-possessed-leader/unit.ts)支持 [`enemy_1062_rager_2`](../../../research/evidence/enemy-e6-b-20261211/tables.json#L21) 仅组长等级 0，悬赏 `enemyeffect_16_3`。

[默认模式](../../../research/evidence/enemy-e6-b-20261211/config.json#L18118)按[普通步行](../README.md#普通步行)以单体物理攻击阻挡者。客户端 26-11-27 的 Attack 动画长 40 帧，第 20 帧触发，映射速度 1，缩放上限 1。

[生命流失](../../../../packages/battle/src/content/enemies/main-06/enraged-possessed-leader/deterioration.ts)复用[固定数值周期流失](../../../../packages/battle/src/content/common/effects/hp-loss.ts)。[模板 282](../../../research/evidence/enemy-e6-b-20261211/config.json#L24669)自入场后每满 30 Tick 造成 500 点无来源、无途径的真实流失。没有击杀归属，跳过公式和输出增减，不触发受击回复，允许致死。生命上限变更不改变每跳数值。 [PRTS · 狂暴宿主组长](https://prts.wiki/w/狂暴宿主组长)
