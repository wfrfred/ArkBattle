# 撼地者（Earthshaker）

## 特性与普攻

- 当前表 `subProfessionId=hammer`。已接入[佩佩](pepe.md)与[怒潮凛冬](zima-the-raging-tide.md)，两人常态阻挡 2、基础间隔 1.8 秒，攻击范围由精英阶段格表和有效范围修正决定。
- 起手按自身阻挡顺序优先取一个主目标，允许合格的范围外或空中阻挡者，其余按有效范围内地面目标的仇恨补选。锁定持续到释放前，原目标死亡时中止并清冷却。释放时以主目标当前位置补选半径 1 内的合法地面副目标，按单位 Ref 去重，人数不受阻挡量限制。见 [Case 66](../../../../research/cases/66-earthshaker-splash-and-highland.md)、[Case 07](../../../../research/cases/07-action-timing-and-animation.md)。
- 同一轮只采一次物理命中。主伤 NORMAL、副伤 SPLASH，均为 MELEE。各笔读实际攻击力，副伤另乘特性 `attack@atk_scale_2`，分别过防御与保底。个体附着、特性副伤的防后修正及独立伤害由技能或天赋提供。见 [Case 38](../../../../research/cases/38-damage-classification-and-permissions.md)。

## 模组和共享程序

- HMR-X 一级按实际施法名单含主目标计数，达到 `cnt`（3）后主副目标的防前攻击项均乘 `atk_scale_e`（1.15）。独立高台波另查生效中的指定攻击或技能名单。四名撼地者的常规模组均为 X，当前无 Y。佩佩 RA-α 单独解析。
- [attack.ts](../../../../../src/content/operators/guard/earthshaker/attack.ts) 提供完整普攻 `createNormal`、单主目标锁定与释放、地面查询、圆形补选、`strike` 和 `moduleScale`。行为可单独选主、给定中心、半径及额外目标，也可只复用输出。按主目标身份区分伤害，允许空主目标。
- 具体绑定见 [Prefab 与 Holder](../../../../research/evidence/earthshaker-20261211/README.md)。奥达、祐天寺若麦待接入，奥达已证的动态主副分类见 Case 38，尚未装配两人的具体攻击与技能。
- [L3 验收](../../../../../test/content/operators/guard/earthshaker/earthshaker.test.js)覆盖锁定后移动、释放时补选、两人到三人门槛、主副伤倍率及独立扣防。
