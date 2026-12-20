# 愧悔魂灵圣杯

[参数](../../../../packages/battle/src/content/enemies/main-14/penitent-chalice/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-14/penitent-chalice/unit.ts)支持卫戍协议 V3_1_1 非教学 h07_02、h07_02_s 波次 `enemy_1430_lrrook` 等级 0。基础生命 100000，按[关卡覆写](../../../../packages/battle/test/fixtures/arknights/level_act1autochess_h07_02.json#L5713)可为 60000。[默认模式](../../../research/evidence/enemy-e6-c-20261211/config.json#L12449)飞行，运动学刚体，无普攻。

[分摊光环](../../../../packages/battle/src/content/enemies/main-14/penitent-chalice/talent.ts)覆盖[半径 1.7](../../../research/evidence/enemy-e6-c-20261211/tables.json#L5520)内同侧地面普通目标，排除圣杯与已获分摊者。离开范围、消失或离场时撤销对应保护，重新出现后按接触重新判断。多只圣杯不会对同一笔伤害重复分摊。

[模板 3569](../../../research/evidence/enemy-e6-c-20261211/config.json#L29670)在 `resource.hp.decrease.receiving` 按优先级 −3000 检查受保护者当前为 WALK。可修改的物理、法术、真实和元素生命伤害保留当前值的 5%，实际差额同步对圣杯结算有源真实伤害，禁受击回复。取消、锁定数值和生命流失不产生差额。转伤以[光环来源](../../../research/cases/39-death-attribution-and-attribute-ranges.md#L16)为来源，仅跳过来源公式，保留目标公式和普通接收。原目标后续实际扣血量不改变已转差额。

[Case 114](../../../research/cases/114-enemy-devour-counted-damage-and-transfer.md#L19)另有类瞬杀标记过滤，当前范围未见实际生产者。见[先减伤再分摊、来源与消失回归](../../../../packages/battle/test/content/enemies/main-14/penitent-chalice.test.js)。
