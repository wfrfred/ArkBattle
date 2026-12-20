# 心虚设计师

[参数](../../../../packages/battle/src/content/enemies/act43side/guilty-designer/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act43side/guilty-designer/unit.ts)支持卫戍协议 V3_1_1 非教学 `enemyeffect_16_11` 候选 `enemy_10097_crshd` 等级 0。[两模式](../../../research/evidence/enemy-e6-a-20261211/config.json#L22331)均绑定空交战能力，可被阻挡，体积 1，无普攻。常态随移动转向。

[正面防护](../../../../packages/battle/src/content/enemies/mechanics/frontal-protection.ts)与[圆仔](../rogue-4/yuan-zai.md)同规则。[模板 1976](../../../research/evidence/enemy-e6-a-20261211/config.json#L34981)在伤害接收时读取真实伤害源与自身的当前格列。来源在当前面朝的一侧时，物理和法术伤害保留 20%。同列、背后、无当前来源以及其他伤害类型不减免。

[阻挡损伤](../../../../packages/battle/src/content/enemies/act43side/guilty-designer/talent.ts)按[模板 1974](../../../research/evidence/enemy-e6-a-20261211/config.json#L34891)从真实阻挡关系成立开始，每满 30 Tick 按心虚设计师当前攻击力的 [15%](../../../research/evidence/enemy-e6-a-20261211/tables.json#L5572) 对阻挡者造成神经损伤。解除关系即撤销，重新阻挡重新计时。见[阻挡回归](../../../../packages/battle/test/content/enemies/act43side/guilty-designer.test.js)。

本模式[未见摄影区生产者](../../../research/evidence/enemy-e6-a-20261211/README.md)，不触发摄影区转背、锁定朝向或出区恢复。
