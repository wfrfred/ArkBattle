# 重犯、传奇重犯

[参数](../../../../packages/battle/src/content/enemies/act15d0/recidivist/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act15d0/recidivist/unit.ts)支持 [`enemy_1121_lifbos`、`enemy_1121_lifbos_2`](../../../research/evidence/enemy-e5-b-20261211/tables.json#L41) 等级 0。卫戍协议中，两型均为特殊敌候选，分别带普通与老练囚犯、老练与强壮囚犯。

[三个模式](../../../research/evidence/enemy-e5-b-20261211/config.json#L338)均按[普通步行](../README.md#普通步行)以物理近战攻击阻挡者。客户端 26-11-27 绑定的攻击动画长 70 帧，第 30 帧触发，映射速度 1，缩放上限 1.1。

按[囚犯禁锢](prisoner.md)计数，禁锢期间额外获得 300 防御。首次解放时先撤销防御加成并获得共同的 50% 攻击加成，再触发[全场解放](../../../../packages/battle/src/content/enemies/act15d0/recidivist/uprising.ts)。

[选择与效果](../../../research/evidence/enemy-e5-b-20261211/README.md)覆盖同阵营、存活、在场且可选的普通类别单位。仅结束仍持有的禁锢，每个同伴执行自己的解放程序。已解放者和后来入场者不受本次联动影响。

[回归](../../../../packages/battle/test/content/enemies/act15d0/recidivist.test.js)覆盖普通阶段与警示阶段遇到麻痹的差异、本击加成及离场暂不可见的同伴。
