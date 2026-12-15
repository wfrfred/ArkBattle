# 散射手（Spreadshooter）

## 分支特性与一级模组

- 基础（已实现）：普通攻击直接结算射程内所有合法地空对象的物伤，释放前获取全量名单，不以阻挡数限制。独立近排区域 `1-3`（自身格及面前一列三格）内的目标获得 1.5 ATK 倍率；不是单目标溅射或扩展射程。依据 `character_table.char_440_pinecn.atk_scale`、[奥斯塔](aosta.md) MeleeAttack 与方向天赋、[Case 33](../../../../research/cases/33-targeting-and-targetable-pipeline.md)。
- RPR-X（已实现）：近排特性倍率由 1.5 提高到 1.6，其他范围的倍率及目标资格不变；`uniequip_002_aosta`、`uniequip_002_kichi` 等一级 `atk_scale=1.6`。
- RPR-Y（待支持实例）：假日威龙陈 `uniequip_003_chen2` 一级属性 `cost=-8`，降低静态基础部署费用而非临时最终费用调整；普通属性解析可直接承载，不需要分支专属行为包装，尚无已接入该模组的角色。

## 共享程序与边界

- [attack.ts](../../../../../packages/battle/src/content/operators/sniper/spreadshooter/attack.ts) 的 `createAttack` 建立直接全量群攻，`createPreparedAttack` 供需要精确持久 Action 状态和轮级数据的攻击形态使用（例如吉星绑定当次 Activation）。须在准备时满足资格并有目标方开始，释放时重查名单，无目标则取消并清冷却；逐目标复验实际接收资格，附加行为先于本笔主伤害，附加行为与轮末后继可读取本轮数据。具体模式的时序、附加输出与轮末逻辑由角色配置，不推定所有技能形态都直接攻击整个范围。
- [trait.ts](../../../../../packages/battle/src/content/operators/sniper/spreadshooter/trait.ts) 的 `closeRangeAttack` 使用独立格范围与倍率，复用 [狙击公共近距来源倍率](../../../../../packages/battle/src/content/operators/sniper/common/close-range.ts)；不改变选敌射程。其他角色实际近排范围绑定、特殊伤害是否使用该倍率及模式差异需按能力核实。

## 已接入干员

- [奥斯塔](aosta.md)（X）、[吉星](kichisei.md)（X）。

## 分支验收

- [L3 · spreadshooter.test.js](../../../../../packages/battle/test/content/operators/sniper/spreadshooter/spreadshooter.test.js)：释放时获取完整地空范围名单、逐目标近排倍率。
