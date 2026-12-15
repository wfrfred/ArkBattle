# 斗士（Fighter）

## 分支特性与一级模组

- 基础阻挡容量 1，普通单目标近战物理攻击，优先选择自身合格阻挡者。原表 `character_table.char_155_tiger` 等，使用标准 Blocker 和 [melee](../../../../../packages/battle/src/content/common/targeting.ts)。
- FGT-X 额外提供 15% 物理闪避。原表 `uniequip_002_jaksel`、`uniequip_003_f12yin` 的 `prob`，各自直接装配标准 [dodge](../../../../../packages/battle/src/core/effects/protection/index.ts)。各来源独立判定，成功取消后停止抽样，见 [Case 38](../../../../research/cases/38-damage-classification-and-permissions.md)。
- FGT-Y 在生命比例大于或等于 50% 时额外获得 10 攻速，部署及每 Tick 检查，跌破后再回到半血即恢复。山从组件取得门槛，贝洛内的黑板亦有 `hp_ratio`。见 [Case 64](../../../../research/cases/64-fighter-threshold-and-bellone.md)。

## 共享程序与边界

- 普攻和 S1 强化轮共用[近战普攻槽](../../../../../packages/battle/src/content/operators/common/attack.ts)与 `melee` 选敌，强化轮另用 `hasMeleeTarget` 检查目标。各自保留攻击轮的抽样和命中前处理。[杰克](../../../../../packages/battle/src/content/operators/guard/fighter/jackie/attack.ts)直接按倍率结算。[山](../../../../../packages/battle/src/content/operators/guard/fighter/mountain/talent.ts)选到目标后先消费已有的战栗标记，再为已解锁的巨力重拳抽样一次，整轮共用倍率和减攻效果。[贝洛内](../../../../../packages/battle/src/content/operators/guard/fighter/bellone/attack.ts)按轮确定倍率、逐击施加家族手段。
- [module.ts](../../../../../packages/battle/src/content/operators/guard/fighter/module.ts) 的 `createModuleY` 维护条件攻速，`moduleYHooks` 按模组配置在入场时装配。门槛遵循项目数值精度，独立于精力充沛。
- 闪避成功后的攻速、反击与战栗分别归杰克、山。高阶模组对天赋的替换由各自的参数解析和天赋程序处理。

## 已接入干员

- [杰克](jackie.md)（X）、[山](mountain.md)（X、Y）、[贝洛内](bellone.md)（Y，含牵绊）。

## 分支验收

- [斗士 L3](../../../../../packages/battle/test/content/operators/guard/fighter/fighter.test.js) 验证 Y 的满血、恰半、跌破及重复跨线。X 的独立闪避由公共伤判负责，成功后继见各干员验收。
