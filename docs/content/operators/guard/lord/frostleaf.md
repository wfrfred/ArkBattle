# 霜叶

## 支持范围

- `char_193_frostl`，领主；两项技能、天赋、X 模组 `uniequip_002_frostl` 全部阶段。基础天赋键 `1` 用 `rangeOverride` 增大作战范围并延长基础攻击间隔，保留原表精英阶段范围。精二的 0.15 秒已计入 Unit 定义，场下直接读取 43.5 Tick。普通远近攻击及一级模组附伤为分支共享机制。
- 一级模组独立附伤在主伤害接收前结算；附伤来源公式事件整体排除，目标公式及接收仍有效，`frostl_e_002_tr` 无 NORMAL 过滤，见[附加伤害研究](../../../../research/evidence/resource-mechanisms-20261114/damage/addition-reception/README.md)。
- 验收：[霜叶测试](../../../../../packages/battle/test/content/operators/guard/lord/frostleaf.test.js)、[领主分支](../../../../../packages/battle/test/content/operators/guard/lord/lord.test.js)。

## 关键机制与依据

- **S1 强化减速攻击**：免除通常的远攻倍率衰减，强化攻击按自身候选资格发动，激活后确定名单；绑定实际阻挡者也使用独立 S1 弹道和时序（40F/16F），命中时附加减速。依据 [PRTS 技能备注](https://prts.wiki/w/霜叶#技能) 与技能 `move_speed`、`duration` 参数。
- **S2 减速束缚**：继续普通远近攻击规则，命中必定减速并按概率束缚，持续时间用 `debuff`，概率用 `prob`。依据固定表及既有 Prefab 配置核对。
- **X 模组天赋升级**：新增天赋键 `10` 的寒冷与原天赋键 `1` 共存，并可和技能控制独立触发。寒冷沿用标准对敌模板 `applyColdForEnemy`；依据 `battle_equip_table.json`。

## 取舍与未核实项

- 概率于发射时抽，实际命中才施加对应效果；固定种子按项目随机基线。减速使用 DEFAULT 竞争保留不同强度实例，独立覆盖类型暂无直接配置证据。
- 控制沿用 [Effect](../../../../architecture/effect.md) 的标准异常免疫、抵抗及施加契约；寒冷使用可抵抗 DURATION，S2 束缚当前为固定期限、不可抵抗施加，原生是否可抵抗尚未单独核实。
