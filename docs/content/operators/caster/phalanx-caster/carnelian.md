# 卡涅利安

## 支持范围

实现 `char_426_billro` 全部合法精英、等级、潜能、信赖，三个技能 1–10 级以及 `uniequip_002_billro`（PLX-X）、`uniequip_003_billro`（PLX-Y）各三级。
[分支契约](README.md) · [个人验收](../../../../../packages/battle/test/content/operators/caster/phalanx-caster/carnelian.test.js) · [Case 95](../../../../research/cases/95-phalanx-charge-and-snow.md#卡涅利安)

## 关键机制与依据

- 三技能手动自回，支付前按本次激活的 SP 取普通或满蓄档，随后清空余额。三个技能均无额外开场，攻击动作 32F，第 10F 释放。[技能与动作](../../../../research/evidence/b5-phalanx-20261211/prefabs.json)
- 生命之餐按当前生命上限治疗，受普通禁疗限制。PLX-X 二、三级先按档提高上限再治疗，结束撤销。蓄势待发每 0.2 秒检查一份门槛，PLX-Y 升级增加回技，满蓄技能期间降低仇恨。[天赋和模组](../../../../research/evidence/b5-phalanx-20261211/tables.json)
- 沙暴守卫增加攻击与防御。满蓄保留整份通常防抗，和 PLX-X 的部分保留互斥。沙缚镣锁缩短基础间隔，普通档停顿，满蓄另增攻击并改为束缚。[原表](../../../../research/evidence/b5-phalanx-20261211/tables.json)
- 食噬之印扩至 x-2，攻击增幅按整秒刷新，20 秒封顶。满蓄先上印，再结算当击，最多五层。仅实际来源输出享受对应印记增幅。[伤害事件](../../../../research/evidence/b5-phalanx-20261211/holder.json) · [比例窗口](../../../../research/evidence/b5-phalanx-20261211/native.json)

## 取舍与未核实项

印记按 Card 身份分组，预置单位回退到部署实例。结束清印按原生键跨来源处理。多个同名来源同时施加的表现仍以 [Case 95 的证据边界](../../../../research/cases/95-phalanx-charge-and-snow.md#卡涅利安) 为准。
