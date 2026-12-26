# 野鬃

## 支持范围

- `char_496_wildmn`，E0–E2 合法养成、S1、S2、CHG-X（`uniequip_002_wildmn`）三阶段；卫戍经济及额外羁绊不接入。冲锋手击杀/返费归[分支](../../../../../packages/battle/test/content/operators/vanguard/charger/charger.test.js)。
- S1 入场一次 PASSIVE 攻速时限增益。冲锋手普通击杀1 DP、X 为2；撤退常规返费于初始费用上限以内，X 返回本次实付。
- 验收：[野鬃测试](../../../../../packages/battle/test/content/operators/vanguard/charger/wild-mane.test.js)。

## 关键机制与依据

- **天赋**：部署时仅对本账户在手的基础职业 GUARD Card 减少 1 点最终费用。冷却不影响获益，外部隐藏或被排除出战时不获益。精一仅首部署、精二每次累计最多5层。存于目标 Card，成功付款后 beforeDeploy 消费；失败、来源离场、目标冷却不提前消费。模组2/3 的再部署时长由普通 Card 参数承载。依据 [Case24](../../../../research/cases/24-deployment-cost-and-supply.md#凛御银灰-x3-与野鬃) 与 [Card 组件](../../../../research/evidence/card-rules-20261122/README.md)。
- **S2**：切换攻击模式、扩大范围并加攻；推力正常沿部署方向，离朝向扇区超过45度或距中心不超过0.25格，改为径向且减两级。依据原表 `skchr_wildmn_2.attack@force`、`knockback[dir]`、[Case 15](../../../../research/cases/15-locomotion-native-semantics.md) 和[资源绑定摘录](../../../../research/evidence/operator-memo-bindings-20261208/wild-mane.md)。

## 取舍与未核实项

- 普通及两技能动画使用通用离散攻速模型、无倍率上限，具体绑定见[资源绑定摘录](../../../../research/evidence/operator-memo-bindings-20261208/wild-mane.md)。不复制客户端表现；沿用公共重量/冲量规则，角度及径向修正归本地 S2。
