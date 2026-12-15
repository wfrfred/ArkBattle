# 遥

## 支持范围

普通战斗全部合法养成、潜能、三技能和 BLS-Y 三级。共性见[护佑者](README.md)，个人验收见 [L4](../../../../../packages/battle/test/content/operators/supporter/abjurer/haruka.test.js)。

## 关键机制与依据

- [Case 97](../../../../research/cases/97-abjurer-sanctuary-and-bubbles.md)、[实际能力绑定](../../../../research/evidence/b6-abjurer-20261211/prefabs.json)和[动画](../../../../research/evidence/b6-abjurer-20261211/animations.json)确定普通攻击或技能治疗与给泡共用一次机会。主目标与低血比无泡友军分别锁定，后者允许满血、禁疗和自己。仅有给泡对象也消耗本轮冷却。弹速 10，普通、S1、S2 各为 48/15F、48/6F、48/16F，三技能付费前开场 10/8/8F。S3 主疗固定前摇 0.2 秒，给泡独立走 30/10F。
- 浮泡离圈保留，基本庇护参与标准竞争。敌方来源成功造成 HP 实损才启动 0.5 秒倒计时，后续伤害不延长。先拆泡，再按精二天赋普通治疗，活源取破泡时攻击，失源回退给泡时攻击。高阶 Y 独立判定外部技力。S1 提攻速，破泡后从原宿主周围八格选一名其他无泡友军，可超出原射程。见[触发模板](../../../../research/evidence/b6-abjurer-20261211/holder.json)和[取值控制流](../../../../research/evidence/b6-abjurer-20261211/native.json)。
- S2 同次部署第二次起无限持续并提高攻击。治疗和给泡分别加名额，Y 专三可三疗双泡。每笔有源成功 HP 治疗按接收量独立在受益者周围选地空敌人，正量过疗、破泡治疗也触发。按接收量乘技能倍率作为固定威力，跳过来源公式，保留法抗和接收。见[原表](../../../../research/evidence/b6-abjurer-20261211/tables.json)与[治疗结算](../../../../research/cases/29-hp-and-ep-healing-settlement.md)。
- S3 扩展范围、提高攻击并缩短基础间隔，给新旧泡附加增强庇护，结束只撤增强。倒计时内每笔合格实损都可反制实际敌方来源，不查射程。按 [Case 97](../../../../research/cases/97-abjurer-sanctuary-and-bubbles.md#L23)，反制时已无敌或具有浮空免疫的来源直接跳过，免疫解除后不会补发浮空或伤害。普通浮空拒绝重复，重量大于 3 时减半。成功施加后 0.5 秒首伤，随后每秒检查普通或强制浮空有效旗标再算法伤，只绑定本次 `installLevitate` 返回的实例。重入替换的浮空不继承这份伤害。见[控制语义](../../../../research/cases/15-locomotion-native-semantics.md)。

## 取舍与未核实项

按项目 30 Hz 时钟推进浮泡和反制。反制有源时每次取当前攻击力，失源后按反制触发时攻击力作无源固定威力，原生失源分支的动态值继承时点未独立实测。
