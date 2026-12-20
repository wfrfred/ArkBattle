# 自制投石机

卫戍协议 V3_1_1 非教学普通敌人。支持 `enemy_10162_mnctpt`，`enemyeffect_17_6` 第二轮候选，未见静态出兵。

受阻与远程分别沿两个 AbilitySelectableGroup 进入 Normal，绑定 `Attack`。优先阻挡者，否则在半径 4 按仇恨选择地空目标。动画 90 帧，缩放上限 1，第 72 帧释放，隔 9 帧各追加一枚。三弹沿用同一主目标和同一轮命中判定，后续发射时若原目标已离场则回退至起手输入根格。

普通弹速度 8，寿命 10 秒。每枚抵达时独立重查半径 0.5 的地空目标，忽略迷彩，造成物理溅射。Special 的 `Attack_2` 和随机偏移弹要求 `trap_pirene_func[enemy][real]`，本模式未见喷泉供给。

[原表](../../../research/evidence/enemy-e6-b-20261211/tables.json#L2930) · [Prefab](../../../research/evidence/enemy-e6-b-20261211/config.json#L9541) · [弹道](../../../research/evidence/enemy-e6-b-20261211/config.json#L22291) · [装配](../../../../packages/battle/src/content/enemies/act48side/makeshift-catapult/unit.ts) · [回归](../../../../packages/battle/test/content/enemies/act48side/makeshift-catapult.test.js)
