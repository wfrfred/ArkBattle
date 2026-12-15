# 拜松

## 支持范围

- `char_325_bison`：普通战斗 E0–E2、普攻、天赋、S1/S2、PRO-X（`uniequip_002_bison`）各级；不含卫戍专用政策。S1 仅加 DEF；PRO-X 在当前实际阻挡至少一敌时提供 DEF 乘区。
- 验收：[拜松测试](../../../../../packages/battle/test/content/operators/defender/protector/bison.test.js)、[铁卫共享机制](../../../../../packages/battle/test/content/operators/defender/protector/trait.test.js)。

## 关键机制与依据

- **天赋·交叉掩护**在正式入场时生效。自身及部署朝向后格的合格友军获得固定 DEF，场下采样不计这项自身加防。普通天赋仅先锋/近卫，X3 扩展为八种基础职业；只匹配基础职业，不以额外职业取代。依据 `char_325_bison`、`uniequip_002_bison`、[PRTS 拜松](https://prts.wiki/w/拜松)及[原生 Validator 取证](../../../../research/evidence/operator-memo-bindings-20261208/bison.md)。
- **S2·深化阵线**：自身切换 mode 1 停止普通攻击、清空 Range、增加 DEF 与嘲讽，不借用缴械异常；周围四格的合格友方受众 DEF 乘算，不限职业，并随当前资格、新入场与技能生命周期更新。依据 `skchr_bison_2`、[组件](../../../../research/evidence/targeting-pipeline-20261109/content/selected-prefabs.json)。

## 取舍与未核实项

- 两种光环按来源、目标和效果作用域组合，已附加效果按当前资格与范围决定是否生效，失格在下一次逐 Tick 刷新清理，新合格者入场或刷新附加，来源退场或技能结束清理；沿用普通受选限制。
- 普攻沿用公共阻挡优先近战与静态时序。2026-12-08 普通天赋及 X3 的基础职业校验结论限于已核实静态 native 路径，未验证活跃 XLua；11-24 客户端普通 MeleeAttack 的 `_maxAnimScale=1.1`，见[配置定位](../../../../research/evidence/operator-memo-bindings-20261208/bison.md)。
