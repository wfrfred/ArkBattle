# 拉普兰德

## 支持范围

- `char_140_whitew`，两项技能、天赋及 LOR-X（`uniequip_002_whitew`）全部阶段；普通攻击及一级模组同轮法术附伤（保留独立伤害请求及本轮命中判定）沿用[领主共享机制](../../../../../packages/battle/src/content/operators/guard/lord/)与[附伤研究](../../../../research/evidence/resource-mechanisms-20261114/damage/addition-reception/README.md)。
- 验收：[拉普兰德测试](../../../../../packages/battle/test/content/operators/guard/lord/lappland.test.js)。

## 关键机制与依据

- **天赋·精神摧毁**：攻击命中施加沉默，按实际天赋等级决定时长；独立计时，不随来源离场或技能结束移除；沉默与脆弱均非自动可抵抗状态。沉默在普通攻击附件阶段施加。依据原表天赋键 `1` 与 [攻击附件顺序](../../../../research/cases/27-attack-additions-and-damage-events.md)。
- **S1·日晷**：攻击回复自动发动，永续提高攻击力并获得物理闪避，不是固定次数抵挡，也不改变攻击形态。依据 `skchr_whitew_1` / `evade_physical` 与[接收模板配置](../../../../research/evidence/reception-stages-20261115/content/resource-search.json)。
- **S2·狼魂**：攻击回复自动发动，切换为独立双目标法术攻击并取消远攻惩罚。同一轮 Ability 决定全部绑定目标的途径：阻挡者触发 Combat 时整轮直接命中，否则逐目标发射狼魂弹道。依据[攻击类别配置](../../../../research/evidence/resource-mechanisms-20261114/damage/dynamic-classification.json)、[整轮选择](../../../../research/evidence/targeting-pipeline-20261109/binding/upstream/bodies.json)和[名单输出](../../../../research/evidence/targeting-pipeline-20261109/binding/native/bodies.json)。
- **LOR-X·天赋升级**：二级起命中独立施加脆弱，与沉默分别计时；单独沉默免疫不妨碍脆弱，脆弱在主伤害接收前生效。依据 `whitew_equip_1_2_p2` / `whitew_equip_1_3_p2`、[伤害分类与接收权限](../../../../research/cases/38-damage-classification-and-permissions.md)。

## 取舍与未核实项

- S1 不重置攻击；S2 依[模式切换契约](../../../../research/cases/07-action-timing-and-animation.md)清理旧执行及冷却，独立攻击形态不改写其他物理伤害。已发射弹道保留类别与倍率，来源离场按[弹道生命周期](../../../../research/cases/18-projectile-source-and-target-lifecycles.md)结算。
- 整轮近远途径结论限于已核实的静态普通路径；沿用二维、30 Hz 和标准时序模型，不复刻挂点与协程微时序。具体 Ability、动画及弹速绑定见[原配置定位](../../../../research/evidence/operator-memo-bindings-20261208/lappland.md)。
