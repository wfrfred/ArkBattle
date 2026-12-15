# 玛恩纳（Młynar）

## 支持范围

- `char_4064_mlynar`，普通低地部署。支持全部合法养成、潜能、三技能各十级和 LIB-X（`uniequip_002_mlynar`）各三级。部署初始蓄势和阻挡见[解放者](README.md)。
- [能力实现](../../../../../packages/battle/src/content/operators/guard/liberator/mlynar/) · [分支验收](../../../../../packages/battle/test/content/operators/guard/liberator/liberator.test.js) · [个人验收](../../../../../packages/battle/test/content/operators/guard/liberator/mlynar.test.js)

## 关键机制与依据

- **游侠**在来源公式乘攻击倍率。以本人及八邻根格统计在场存活敌人，达到门槛时切换倍率并获得 HP 受伤减免，包含真实、元素伤害。X 二、三阶替换这组天赋参数。见[天赋与装备](../../../../research/evidence/liberator-20261211/tables.json)。
- **无动于衷**提高本人嘲讽。含自身和后入场的卡西米尔干员受到有敌方来源的伤害时，以玛恩纳实时攻击力反击。反伤继承原途径和命中样本，抵挡不阻止反击，轮级失手仍影响反伤。见[Case 67](../../../../research/cases/67-liberator-charge-and-retaliation.md)。
- 三技能都有 10 帧开场，完成后支付、恢复阻挡并开始计时。S1 和 S3 以 36 帧主段第 16 帧释放，S2 以 48 帧主段第 8、17 帧打击同一目标。见[实际组件](../../../../research/evidence/liberator-20261211/prefabs.json)和[动画映射](../../../../research/evidence/liberator-20261211/animation.json)。
- **未声张的怒火**提升防御，近战单目标物理攻击。结束时清层，下一次普通周期重新发布面板。**未宽解的悲哀**扩大范围、增加基础间隔，可手动停止。自身二连击取得合格击杀时保留蓄势，反杀不计。见[技能模板](../../../../research/evidence/liberator-20261211/holder.json)。
- **未照耀的荣光**按至少一份蓄势及 `trait_up` 重建面板加成，地空多目标近战物理攻击。光环接触时要求地空普通目标、通过禁选检查，豁免迷彩。合格敌人受到卡西米尔来源的 NORMAL 或 SPLASH 时，先受一笔玛恩纳的 ADDITION 真伤。真伤和反伤均跳过来源公式，保留来源输出与接收。整轮输出完毕后扣减本轮合格击杀对应的特性加成，附伤收头计入，队友触发及反杀不计。见[击杀与来源依据](../../../../research/cases/67-liberator-charge-and-retaliation.md)。

## 取舍与未核实项

- 游侠门槛按项目逐 Tick 采样，蓄势保留整秒阶梯。反伤与附伤沿入站请求传递命中三态，采用[项目时序与同步伤害政策](../../../../architecture/semantics.md)。原生判断基于静态证据，未做实机帧校准。
