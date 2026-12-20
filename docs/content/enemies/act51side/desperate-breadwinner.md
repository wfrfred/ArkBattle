# 搏命养家者

[参数](../../../../packages/battle/src/content/enemies/act51side/desperate-breadwinner/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act51side/desperate-breadwinner/unit.ts)支持卫戍协议 V3_1_1 非教学 `enemyeffect_18_7` 候选 `enemy_10196_ubba` 等级 0。[默认模式](../../../research/evidence/enemy-e6-b-20261211/config.json#L15204)步行，体积 1，仅以单体物理攻击阻挡者。Attack 长 50 帧，第 19 帧命中，缩放上限 1。

[光环](../../../../packages/battle/src/content/enemies/act51side/desperate-breadwinner/talent.ts)半径 1.7，覆盖自身和同侧可选的地空普通单位。[模板 6710](../../../research/evidence/enemy-e6-b-20261211/config.json#L27983)在通用接收阶段先将物理和法术伤害降低 [25%](../../../research/evidence/enemy-e6-b-20261211/tables.json#L3343)，真实伤害和元素伤害不变。同名光环不叠加，离开范围或来源离场后撤销对应贡献。见[重叠回归](../../../../packages/battle/test/content/enemies/act51side/desperate-breadwinner.test.js)。

[警戒塔联动](../../../research/evidence/enemy-e6-b-20261211/README.md)要求 `ubtower_warning_mask[target]`。当前模式没有相应标记来源，未启用 Warning 追踪、追踪加速、到位停止或警戒优先攻击。
