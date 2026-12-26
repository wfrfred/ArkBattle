# 浊心斯卡蒂

## 支持范围

支持 `char_1012_skadi2` 常规养成、全潜能、三技能 1–10 级、BAR-X（`uniequip_002_skadi2`）和 BAR-Y（`uniequip_003_skadi2`）三级，以及精一解锁的斯卡蒂的海嗣。共性见[吟游者](README.md)，个体验收见[浊心斯卡蒂测试](../../../../../packages/battle/test/content/operators/supporter/bard/skadi-the-corrupting-heart.test.js)。

## 关键机制与依据

- 解锁远古血亲后，开局登记初始库存为一的 `token_10017_skadi2_dedant` 唯一卡。稳定牌主决定重部署后复用哪一张牌，当次在场主人的身份控制出牌和在场寿命。高低台均可用、无朝向、5 费、零人口，装置类、无敌、禁疗。BAR-X 二三级从 Token 天赋和 `respawn_time` 分别取得寿命及离场冷却。[原表](../../../../research/evidence/b6-bard-20261211/tables.json) · [海嗣](https://prts.wiki/index.php?oldid=445825)
- 海嗣共鸣跟随所选槽位、开技、关技及中途入场。合并范围只对相关能力生效，保留本体视野。特性立即采样主人，双域内同一目标只获一份。捕食习性取深海猎人档或普通档，BAR-X 也按不同干员计数。[Case 98](../../../../research/cases/98-bard-inspiration-seaborn-and-dust.md#海嗣的独立空间与作用域)
- BAR-Y 技能内同时施加物理、法术固定抵减。二三级的防御和攻击增益随范围变化，首次回技则按双方当次部署身份去重，技力接收受限时不会补发。[模组与海嗣能力](../../../../research/evidence/b6-bard-20261211/prefabs.json)
- S1 同归殊途之吟按原生命上限自疗，再提升生命上限和自然回复。受保护者的 `skadi2_s_1[protect]` 在 HP 减少接收优先级 −2000 处理普通减免后的余额，先向主人结算无来源、不回技的真实流失，再缩减外层伤害。[受击模板](../../../../research/evidence/b6-bard-20261211/holder.json) · [结算顺序](../../../../research/cases/03-dispatch-and-nested-settlement.md)
- S2 同葬无光之愿自动开启，提高回复率，独立采样攻击和防御鼓舞。S3 “潮涌，潮枯”改为攻击鼓舞，停止特性回复。主人每秒按生命上限流失生命。两处 `skadi2_s_3[damage]` 对每个地空目标各等满一秒，分别以主人为来源和攻击样本造成真伤。[Case 98](../../../../research/cases/98-bard-inspiration-seaborn-and-dust.md)

## 取舍与未核实项

技能不设支付前等待，[Begin 帧数](../../../../research/evidence/b6-bard-20261211/animations.json)仅对应演出。S2 按原表无限持续，未模拟社区记录的超长内部上限。海嗣到期及主人离场按无击杀者死亡回收，手撤走主动撤退，均不返费。[部署契约](../../../../architecture/deployment.md)
