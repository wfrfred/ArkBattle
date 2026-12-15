# 伊桑

## 支持范围

- `char_355_ethan`，S1、S2、精英天赋与 AMB-X（`uniequip_002_ethan`）全部合法组合；普通伏击客双类型闪避、嘲讽、群攻及 X 光环归[分支](../../../../../packages/battle/test/content/operators/specialist/ambusher/ambusher.test.js)。
- 伏击客闪避与嘲讽不等于禁选；普通地面群攻、X 减速光环共用当前 Range，但光环的敌方接触与攻击选敌独立，入场检验地面普通目标资格（不受迷彩影响）。X 按自身 Buff 键进入 DEFAULT 组（同名候选仅一个生效，非独立来源组）；离开范围或卸载撤销对应来源子项，其余候选可接替。依据[资源绑定摘录](../../../../research/evidence/operator-memo-bindings-20261208/ethan.md)。
- 验收：[伊桑测试](../../../../../packages/battle/test/content/operators/specialist/ambusher/ethan.test.js)。

## 关键机制与依据

- **缠绕与 S2**：群攻锁定敌方地面普通目标名单，各目标独立抽样束缚；S2 仅强化概率和攻击力，切换中断旧攻击并清间隔。模组升级延长束缚、提高概率。依据 [PRTS](https://prts.wiki/w/伊桑) 和[资源绑定摘录](../../../../research/evidence/operator-memo-bindings-20261208/ethan.md)。
- **S1·花式回旋**：每个命中目标附毒，首次等待1秒后周期 BUFF／ARTS 伤害；共享 EXTEND 组，重施续时而保留首实例数值基数与相位，按当前目标 RES 计算。毒不因来源离场结束，无普通伤害来源，程序来源保留击杀归属 Ref；复用 [poison 公共工厂](../../../../../packages/battle/src/content/common/effects/poison.ts)，周期语义由[公共验收](../../../../../packages/battle/test/content/common/poison.test.js)负责。依据[资源绑定摘录](../../../../research/evidence/operator-memo-bindings-20261208/ethan.md)及 [Case 39](../../../../research/cases/39-death-attribution-and-attribute-ranges.md)。

## 取舍与未核实项

- 命中附件先于本笔普通伤害安装，按标准束缚规则；ALL 按创建顺序、普通锁定复验。光环每 Effect Tick 更新空间接触、重试初次未通过资格的目标；已成立接触不因空地、禁选等资格改变或子项被移除而重建，区域离开或空间缺席才结束接触。依据[接触边界补核](../../../../research/evidence/effect-recharge-and-contact-20261206/contact-boundary/README.md)；采用二维模型、普通动画缩放下限0.1，不复刻 Aura 线程、表现与未证实的抗性/反制。
