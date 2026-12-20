# 新手祭司学徒

[参数](../../../../packages/battle/src/content/enemies/act48side/novice-priest/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act48side/novice-priest/unit.ts)支持卫戍协议 V3_1_1 非教学 `enemyeffect_17_2` 候选 `enemy_10156_mncrer` 等级 0。[默认模式](../../../research/evidence/enemy-e6-b-20261211/config.json#L9741)步行，体积 1，以单体物理攻击阻挡者。Attack 长 33 帧，第 15 帧命中，缩放上限 1。

[死亡模板 4610、4611](../../../research/evidence/enemy-e6-b-20261211/config.json#L26823)在死亡时检查沉默。未沉默时于死亡位置发出[两枚独立弹道](../../../../packages/battle/src/content/enemies/act48side/novice-priest/talent.ts)，均在 21 Tick 后停止，保留来源离场后的寿命。

- [治疗动作](../../../research/evidence/enemy-e6-b-20261211/config.json#L9842)使用 `AdvancedApplyHeal` 的 `heal_scale`。停止时在半径 1.2 内对同侧地空可治疗普通目标施加死亡时攻击力的 [5 倍治疗](../../../research/evidence/enemy-e6-b-20261211/tables.json#L2689)，忽略迷彩，遵守禁疗。
- [水弹选择器](../../../research/evidence/enemy-e6-b-20261211/config.json#L22387)要求一个 `trap_pirene_init` 目标，[治疗节点](../../../research/evidence/enemy-e6-b-20261211/config.json#L12693)使用动态值 3000。当前模式[没有对应喷泉](../../../research/evidence/enemy-e6-b-20261211/README.md)，水弹发出后到期，无受者，不给普通单位追加治疗。

[回归](../../../../packages/battle/test/content/enemies/act48side/novice-priest.test.js)检查弹数、到期时重选和地空层。
