# 咸鳞汁推荐者

卫戍协议 V3_1_1 非教学普通敌人。支持 `enemy_10044_wintun`，`enemyeffect_19_5` 第二轮候选，未见静态出兵。

携桶时移动速度乘 3，没有普攻。首次建立真实阻挡关系即切入 M2 并失去加速，之后脱离阻挡也不恢复。M2 的 `BlockedBoom` 为一次性独立技能，沉默阻止启动。`Attack` 占用 44 帧，第 21 帧向自身所在格投桶。此时仍受阻才对当下阻挡者造成 2.8 倍物伤（Holder 3677、3678，施加方式 NONE），丢失阻挡者仍可投桶。后续 `B_Attack` 只攻阻挡者，36 帧，第 14 帧近战物伤，缩放上限 1。

按弹道的 `_delayAfterReached=10` 取落地后驻留 10 秒，半径 2，每 10 帧重查同侧地面普通单位，含自身。区域独立于投掷者，接触者攻速 +100、物理闪避 80%，重复覆盖按 EXTEND 续期。黑板 `fixed_duration=30` 是附着的秒数上限，弹道另有离区和停止清理。驻留与附着按各自配置解释，未实机复核交界帧。

[原表](../../../research/evidence/enemy-e6-a-20261211/tables.json#L2821) · [Prefab](../../../research/evidence/enemy-e6-a-20261211/config.json#L10243) · [弹道](../../../research/evidence/enemy-e6-a-20261211/config.json#L28464) · [效果](../../../research/evidence/enemy-e6-a-20261211/config.json#L12261) · [装配](../../../../packages/battle/src/content/enemies/act39side/brine-peddler/unit.ts) · [回归](../../../../packages/battle/test/content/enemies/act39side/brine-peddler.test.js)
