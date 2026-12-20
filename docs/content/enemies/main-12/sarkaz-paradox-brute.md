# 萨卡兹悖谬暴虐兵长

卫戍协议 V3_1_1 非教学普通敌人。支持 `enemy_1320_wdrrl_2`，见特殊候选引用，未见静态出兵。只处理本体，不派生同伴。

占用三点阻挡容量。初始与上限均为 1 技力，自然回复为 0。首次有阻挡者时 `AOEAttack` 支付 1 技力启动，忽略沉默，至多发动一次。技能和后续普攻均绑定 `Attack`（55 帧，第 21 帧释放，缩放上限 1）。

Holder 2898 在首笔输出取消原单体伤害并清旗。这里直接构造替代输出，在释放时以主目标当时位置为中心，按 x-5 十字五格重查地面普通目标，各受 1.5 倍近战物伤。主目标仅结算范围内的一笔，失去原目标不改选中心。后续普通攻击只对阻挡者造成单体物伤。

[原表](../../../research/evidence/enemy-e5-b-20261211/tables.json#L7321) · [Prefab](../../../research/evidence/enemy-e5-b-20261211/config.json#L23193) · [效果](../../../research/evidence/enemy-e5-b-20261211/config.json#L23278) · [范围表](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/range_table.json) · [装配](../../../../packages/battle/src/content/enemies/main-12/sarkaz-paradox-brute/unit.ts) · [回归](../../../../packages/battle/test/content/enemies/main-12/sarkaz-paradox-brute.test.js)
