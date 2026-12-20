# 假想敌：淤困

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act1autochess/simulated-parasite/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act1autochess/simulated-parasite/unit.ts)支持 [`enemy_9007_acelem` 等级 0](../../../research/evidence/enemy-e1-a-20261211/configuration.json#L1877) 的步行配置。卫戍协议 V3_1_1 非教学[元素池](../../../research/evidence/enemy-e1-a-20261211/configuration.json#L5127)及 [h08_02](../../../research/evidence/enemy-e1-a-20261211/configuration.json#L16406)、[h08_06](../../../research/evidence/enemy-e1-a-20261211/configuration.json#L17343) 和各自的 `_s` 波次使用此配置。随队敌人由模式层决定。

## 寄生

没有普通攻击。[被阻挡时](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L25032)，在阻挡者上建立[寄生](../../../../packages/battle/src/content/enemies/act1autochess/simulated-parasite/parasitism.ts)，源切换寄生形态并获得[私有自缚](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L14315)。按 [Holder 4354](../../../research/evidence/enemy-e1-a-20261211/holder.json#L2960) 定位到宿主格，项目保留原阻挡关系，在阻挡偏移结束后校正落点。每 6 Tick [复查同源阻挡](../../../research/evidence/enemy-e1-a-20261211/holder.json#L2691)。关系失效、宿主离场或源离场时清理对应附着和自缚，仍存活的源退回默认形态。Reborn 按 Start 停步 30 帧，[结束时恢复默认模式](../../../research/evidence/enemy-e1-a-20261211/holder.json#L69)，无生命回复。

## 损伤

[Holder 4353](../../../research/evidence/enemy-e1-a-20261211/holder.json#L2753)每 30 Tick 按源当前攻击力的 30% 对宿主造成一次法术伤害，普通元素损伤接收量乘 1.3。宿主进入元素爆发恢复期时读取这次恢复的元素类型，按宿主格及上下左右四格选取敌对地空普通目标，分别施加[基础值 1000 的同类损伤](../../../research/evidence/enemy-e1-a-20261211/holder.json#L2927)。恢复中的宿主自然退出候选。

[Blink 与原阻挡的原生关系仍未闭合](../../../research/evidence/enemy-e1-a-20261211/README.md#L15)。数据库的 `1.damage_scale` 未找到对应的 HP 增伤节点，图鉴的低仇恨也缺少绑定，因此沿用基础仇恨，仅放大 EP。

[关键回归](../../../../packages/battle/test/content/enemies/act1autochess/simulated-parasite.test.js)
