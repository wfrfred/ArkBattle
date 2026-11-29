# 霜叶

## 支持范围

- 草稿，两个技能、天赋及 `uniequip_002_frostl` 的三个阶段已有内容实现；已适配共享控制效果。
- 参数解析统一使用 `resolveStandard` 的模组白名单，寒冷调用统一为 `applyCold`。

## 关键机制与依据

- 模组附伤绑定 `buff_template_data.json` 的 `frostl_e_002_tr`，由来源公式事件执行独立附加伤害。模板中没有 NORMAL 过滤条件。
- 该附伤在主伤害接收之前结算；独立附伤的来源公式事件整体排除，目标公式与伤害接收仍有效。见[附加伤害研究](../../../../research/evidence/resource-mechanisms-20261114/damage/addition-reception/README.md)。
- S1 替换攻击免除通常的远程攻击倍率衰减；依据 [PRTS 技能备注](https://prts.wiki/w/霜叶#技能)。
- S2 继续使用普通远近攻击规则；减速及束缚持续时间使用技能 `debuff`，束缚概率使用 `prob`。依据原表及上轮 Prefab 配置核对。
- 模组阶段增加的天赋键 `10` 与原天赋键 `1` 并存；前者用于寒冷，后者包含范围和间隔调整。依据 `battle_equip_table.json`。

## 取舍与未核实项

- 概率在发射时抽样，实际命中才施加对应效果。固定种子的随机序列按引擎基线处理。
- 减速目前使用 DEFAULT 竞争以保留不同强度的实例；专属覆盖类型暂无留存的直接配置证据。
- 控制效果沿用 [Core 契约](../../../../architecture/effect.md#支持范围)；异常免疫和抵抗仍待统一接入。现有草稿回归测试已通过。
