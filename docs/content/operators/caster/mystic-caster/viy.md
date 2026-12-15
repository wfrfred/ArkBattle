# 维伊

## 支持范围

普通战斗全部合法养成、潜能、三技能 1–10 级、在挥刀之前、战争技艺和 MSC-Y 三阶。见[个人验收](../../../../../packages/battle/test/content/operators/caster/mystic-caster/viy.test.js)、[分支契约](README.md)、[原表](../../../../research/evidence/b5-mystic-caster-20261211/tables.json)。

## 关键机制与依据

- [Case 92](../../../../research/cases/92-mystic-charge-and-ammunition.md) 与[攻击绑定](../../../../research/evidence/b5-mystic-caster-20261211/prefabs.json)确认库存上限 9。Y 在 1 份起提供攻速，第一天赋于 3 份起从攻速改为攻击力，发完回到低档。普通形态先发每三份合成的 300% 转置弹，再发主弹和余下的普通储能弹。
- 精二战争技艺按来源和受者保存同一计时器。每次接触增加一层，普通转置弹增加三层。持续五秒，重施刷新期限，保留每秒结算相位。周期按层数以固定威力作有源法伤，不带父轮命中样本。Y 二阶起增加每层威力和上限。初选排除带自身伤害效果的目标，后跳独立选取。见[模板](../../../../research/evidence/b5-mystic-caster-20261211/holder.json)。
- 三个技能均有[五帧开场](../../../../research/evidence/b5-mystic-caster-20261211/animation.json)。S1 自动增速。S2 缩短基础间隔，每枚成功发射后按其份数加攻加速，同轮后发弹重新缓存攻击力。技能结束清除层数。
- S3 将商乘 `merge_hit_cnt` 再加余数，作为主弹的额外接触次数。首段与后跳沿用一次脱手攻击力和命中样本，分别按受者计算。每次抵达后在 [1.7 格](../../../../research/evidence/b5-mystic-caster-20261211/ranges.json)内按已命中次数升序、距离升序重选，单敌可重复，接触至少间隔 0.5 秒。
- [专用计数](../../../../research/evidence/b5-mystic-caster-20261211/native.json)在开启时同步旧库存并按余额封顶。技能内逐次蓄能掷免耗，按剩余弹药减已累计实扣限制新增计数。发射时一次提交名义量与实扣量，包括空库存 0/0。余弹不限制跳数。手停或耗尽后在途弹体继续结算。

## 取舍与未核实项

沿用项目 30 Hz 时序，弹跳使用实际绑定的 0.5 秒间隔。来源注销后沿用发射时的选敌来源快照与缓存威力，伤害来源为空。S3 发射后按原激活检查耗尽，通知内重入结束技能不影响在途弹体。证据范围与原生热更新限制见[归档说明](../../../../research/evidence/b5-mystic-caster-20261211/README.md)。
