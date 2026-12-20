# 拳师囚犯

[参数](../../../../packages/battle/src/content/enemies/act15d0/boxer-prisoner/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act15d0/boxer-prisoner/unit.ts)支持 [`enemy_1118_lidbox_2`](../../../research/evidence/enemy-e5-a-20261211/tables.json#L492) 等级 0。卫戍协议中，特殊敌候选，可带普通囚犯和老练囚犯。

[三个模式](../../../research/evidence/enemy-e5-a-20261211/config.json#L4606)均按[普通步行](../README.md#普通步行)以物理近战攻击阻挡者。客户端 26-11-27 绑定的攻击动画长 30 帧，第 6 帧触发，映射速度 1，缩放上限 1。

按[囚犯禁锢](prisoner.md)计数。解放时除共同的攻击加成外，另加 80% 物理比例穿透，对本次攻击也生效。
