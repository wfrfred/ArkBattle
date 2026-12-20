# 普通囚犯、老练囚犯

[参数](../../../../packages/battle/src/content/enemies/act15d0/prisoner/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act15d0/prisoner/unit.ts)支持 [`enemy_1116_liprr`、`enemy_1116_liprr_2`](../../../research/evidence/enemy-e5-a-20261211/tables.json#L432) 等级 0。卫戍协议中，两型均为拳师囚犯或重犯的随队，老练囚犯也跟随传奇重犯。

[三个模式](../../../research/evidence/enemy-e5-a-20261211/config.json#L5543)均按[普通步行](../README.md#普通步行)以物理近战攻击阻挡者。客户端 26-11-27 绑定的攻击动画长 32 帧，第 13 帧触发，映射速度 1，缩放上限 1。

[禁锢](../../../../packages/battle/src/content/enemies/mechanics/confinement.ts)期间攻速减 50，入场时剩余 4 次攻击。每次普攻释放前检查有效麻痹，未麻痹时扣一次。剩一次进入警示，下一次释放前直接解放并撤销减速，攻击力倍率区增加 50%，本击即可受益。

[计数与警示](../../../research/evidence/enemy-e5-a-20261211/config.json#L15628)分别使用 Holder 385 与 415。后者不检查麻痹，警示中的囚犯可以解放后再被麻痹取消本击。未命中或未造成伤害均不撤销计数。三个模式的近战时序相同，警示用剩余次数表达。卫戍协议没有重新禁锢装置。
