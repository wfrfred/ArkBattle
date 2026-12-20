# 萨卡兹子裔补给车与萨卡兹子裔改装补给车

[参数](../../../../packages/battle/src/content/enemies/main-10/sarkaz-supply-cart/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-10/sarkaz-supply-cart/unit.ts)支持 `enemy_1224_dsuply`、`enemy_1224_dsuply_2`。卫戍协议 V3_1_1 非教学入口为同级子裔链术师与集恨者的随队配置。补给车本身没有死亡派生。

[普攻](../../../research/evidence/enemy-e5-b-20261211/config.json#L16180)受阻与未受阻共用一项远程物理攻击，受阻射击阻挡者，否则在 1.6 格内按仇恨选一个普通地面目标。周期 1.7 秒，客户端 26-11-27 的 Attack 原长 36 帧，第 13 帧发弹，速度与缩放上限均为 1。追踪弹每秒 10 格、寿命 5 秒，造成攻击力 100% 的伤害。

[全图光环](../../../research/evidence/enemy-e5-b-20261211/config.json#L19518)在启用及新单位入场时筛选拥有 `enemy_bloodsucker_mark` 的同侧可选地面造物。沉默暂停光环，恢复后重查全场。每辆车贡献一层，退场或停用时各自撤一层。[两级模板 1061、1062](../../../research/evidence/enemy-e5-b-20261211/config.json#L26573)独立，每级最多 5 层有效，超额来源仍保留。[每层](../../../research/evidence/enemy-e5-b-20261211/tables.json#L4964)提升攻击力 10%。造物计算输出伤害时，每级各按造物当前攻击力 × 10% × 该级有效层数施加凋亡损伤，主伤害被抵挡也可生效。

[标记来源](../../../research/evidence/enemy-e5-b-20261211/README.md#L9)为大君之触、仁慈之触、大君之赐及慷慨之赐，入场观察先于本地标记挂载，[造物身份查询](../../../../packages/battle/src/content/enemies/mechanics/bloodline/bloodsucker.ts)同时识别这四种固有身份与有效标记。[回归](../../../../packages/battle/test/content/enemies/main-10/sarkaz-supply-cart.test.js)用先到场的补给车、后来派生的大君之赐和后续补给车验证两级叠加与撤销。
