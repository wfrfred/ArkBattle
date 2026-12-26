# 砾

## 支持范围

- `char_237_gravel`，双段普攻、精英天赋、S1、S2 及 EXE-X（`uniequip_002_gravel`）三阶段。返费归[分支](../../../../../packages/battle/test/content/operators/specialist/executor/executor.test.js)。
- 验收：[砾测试](../../../../../packages/battle/test/content/operators/specialist/executor/gravel.test.js)。

## 关键机制与依据

- **双段普攻**：同一锁定目标逐段普通物理计算后减半（不是50% ATK），第二段不给 HIT SP；两段完整 RELEASE，逐段结算接收、动作中断及目标存活。依据 [PRTS](https://prts.wiki/w/砾) 及[资源绑定摘录](../../../../research/evidence/operator-memo-bindings-20261208/gravel.md)。
- **小个子支援**：自身基础部署费减1，精二对基础费用符合阈值、DEFAULT 的友方在场单位加 DEF，含有合法资格的装置/召唤物。原生 OriginCostTargetValidator 读取可空的原始费用，缺值不通过而非按0；本项目以关联 Card 的初始化静态基础费为来源，真实 0 费卡通过，无卡预置拒绝，再部署涨费和运行期改费不参与资格判定。普通禁选不排除，孤立排除。单人静态光环在附着与出生时采样资格，后续改费、孤立、消失不撤销或补发；同名组不叠、退场清理。依据 [原生静态光环](../../../../research/evidence/eyjafjalla-20261129/talents/README.md) 与[资源绑定摘录](../../../../research/evidence/operator-memo-bindings-20261208/gravel.md)、[原始费用补证](../../../../research/evidence/origin-cost-validator-20261209/README.md)。
- **S1·影袭**：入场只发动一次，创建独立定时 DEF 增益，随剩余时间衰减；不读取原表 duration=-1 作为时限。依据 [入场样本](../../../../research/evidence/stronghold-opening-operator-effects-20261122/README.md) 与[资源绑定摘录](../../../../research/evidence/operator-memo-bindings-20261208/gravel.md)。
- **S2·鼠群**：入场 MaxHP 快照乘技能倍率为屏障；完整吸收为抵挡，部分吸收扣请求，每秒按最大容量变化同比例衰减剩余额度，耗尽结束。依据 [PRTS](https://prts.wiki/w/砾) 及[资源绑定摘录](../../../../research/evidence/operator-memo-bindings-20261208/gravel.md)。
- **EXE-X·战场附庸**：模组2/3 部署时仅扣本账户正在冷却、无在场单位、卡西米尔 UNIQUE Card 当前剩余再部署时间，不改以后周期，不储存多余额度。通用 EXE-X 返费按实际部署费80%。依据 [Case24](../../../../research/cases/24-deployment-cost-and-supply.md#银灰-x-与砾-x-的两个计时量) 及 [Card 组件](../../../../research/evidence/card-rules-20261122/README.md#再部署计时)。

## 取舍与未核实项

- S1 用剩余比例动态求值，不复刻原生每秒属性采样；S2 保留每秒衰减。比例衰减来自 PRTS，静态客户端帮助方法仅能证明扣量及写回，未闭合衰减速率来源，暂无实机伤后衰减曲线。静态全局光环结论限于普通单人路径，尚无 XLua 实测。

- 原始费用按仓内静态基础费计算契约取值；卫戍升级改写与自由生成单位的原生共享数据归属不提前扩充 Core Card。
