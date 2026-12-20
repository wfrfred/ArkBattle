# 深池逐火护卫

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act22side/dublinn-flamechaser-guard/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act22side/dublinn-flamechaser-guard/unit.ts)支持卫戍协议 `V3_1_1` 非教学模式的 [`enemy_1292_duskld`](../../../research/evidence/enemy-e3-c-20261211/tables.json#L1722)，等级 0，步行入场。护卫可与逐火战士搭配。验证按 ID 构造和入场，投放归模式层。

## 战斗行为

[护卫](../../../research/evidence/enemy-e3-c-20261211/README.md#L10)仅对阻挡者法术近战，Attack 原长 45 帧，第 14 帧出手，缩放上限 1。卫戍共享覆写关闭芦苇天赋，场内也没有燃烧芦苇，不常驻灼燃或减伤。

[余烬](../../../../packages/battle/src/content/enemies/mechanics/ember.ts)沿用原主体和路线。普通形态致命时清洗、脱离阻挡、取消行动，换为次数生命，缴械并初始隐匿。余烬的基础生命上限为 10，仍生效的上限修正继续参与计算。Start 的 30 帧过渡无敌、免疫位移、禁挡并停止移动。之后能移动和被阻挡，受阻显形，脱离 3 秒再隐匿。击破余烬直接终结。自进入余烬起存活 10 秒才触发[主动复生](../../../research/cases/11-damage-apply-and-hp-application.md#manualtriggerreborntalent)，[解除阻挡和清洗](../../../research/cases/11-damage-apply-and-hp-application.md#L110)期间的伤害仍按次数扣除。若余烬存活，再移除次数生命，恢复原上限与全部生命，重置普攻，可再次转为余烬。

[同体复生](../../../../packages/battle/src/content/enemies/mechanics/rebirth.ts) · [玩法回归](../../../../packages/battle/test/content/enemies/act22side/dublinn-flamechaser-guard.test.js)
