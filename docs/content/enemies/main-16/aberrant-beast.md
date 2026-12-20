# 异质裂兽·α

[参数](../../../../packages/battle/src/content/enemies/main-16/aberrant-beast/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-16/aberrant-beast/unit.ts)支持卫戍协议 V3_1_1 非教学 `enemyeffect_16_10` 候选 `enemy_10127_rkmbst_2` 等级 0。[初始模式](../../../research/evidence/enemy-e6-b-20261211/config.json#L3767)步行，体积 1，以单体物理攻击阻挡者。交战使用 A_Attack，长 60 帧，第 24 帧命中，缩放上限 1。

[初始防护](../../../../packages/battle/src/content/enemies/main-16/aberrant-beast/talent.ts)使嘲讽等级 +1、攻击速度 +100，免疫恐惧和睡眠。[模板 3082](../../../research/evidence/enemy-e6-b-20261211/config.json#L25950)对一般来源的物理和法术伤害减免 [50%](../../../research/evidence/enemy-e6-b-20261211/tables.json#L1592)。普通攻击即使超过最大生命的 5%，也不会消耗矿工专属额度。见[回归](../../../../packages/battle/test/content/enemies/main-16/aberrant-beast.test.js)。

[矿工标记与派生模式](../../../research/evidence/enemy-e6-b-20261211/README.md)在当前入口不可达。只有真实来源带 `enemy_mcreep_self_mark` 的物理伤害才消耗上述额度，耗尽后才会转入 M1 并触发 M1Start。模式内没有对应来源，也没有 `enemy_mcreep_able_to_be_blocked` 生产者，因此不开放对矿工的主动攻击、专用交战或破盾转阶段。普通阻挡容量不因此增加。
