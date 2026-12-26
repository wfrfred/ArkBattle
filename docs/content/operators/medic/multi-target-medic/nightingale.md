# 夜莺与幻影

## 支持范围

- 普通战斗的夜莺（`char_179_cgbird`）全部合法精英、等级、潜能、信赖与三技能等级，含无模组、RIN-X（`uniequip_002_cgbird`）和 RIN-Y（`uniequip_003_cgbird`）各三阶段，精二开放幻影（`token_10003_cgbird_bird`）。
- [分支契约](README.md) · [群愈师验收](../../../../../packages/battle/test/content/operators/medic/multi-target-medic/multi-target-medic.test.js) · [夜莺与幻影验收](../../../../../packages/battle/test/content/operators/medic/multi-target-medic/nightingale.test.js)

## 关键机制与依据

- **白恶魔的庇护**随当前治疗范围给普通地空友方加 5／10／15 法抗，潜五再加 2。满血及禁疗单位也能获得法抗。X1 将常态范围扩到 y-3，X2／3 将受者来自任意来源的普通 HP 治疗乘 1.03／1.05。见 [Case 86](../../../../research/cases/86-nightingale-arts-barrier-and-cage.md) 与 [Holder #1136](../../../../research/evidence/b4-multi-target-medic-20261211/holder.json)。
- **治疗强化·γ型**用[公共技能](../../../common/README.md#干员公共技能)的 `createHealUp`，手动启动，30 秒内提高攻击力，保持普通治疗。
- **法术护盾**有治疗目标才消耗一次充能。每名实际受疗者保留原治疗并独立获得额度，按释放时夜莺有效攻击力取样。专三额度为 90%，持续 5 秒，附加 20 法抗。同来源的法抗只生效一份，屏障各自计时，按施加顺序吸收最终 ARTS 伤害，耗尽或到期一并移除该层的法抗。见 [Heal 与 SetAttributeAsDynamicVar](../../../../research/evidence/b4-multi-target-medic-20261211/prefabs.json) 及 [Holder #301](../../../../research/evidence/b4-multi-target-medic-20261211/holder.json)。
- **圣域**手动切换至 y-4，治疗与天赋一起扩展，结束恢复作战默认范围。专三 60 秒内攻击力 +80%，友方法抗乘区 +150%，法术闪避 25%。Y1 将普通、替代及圣域治疗均扩到四人。见[技能与模组原表](../../../../research/evidence/b4-multi-target-medic-20261211/tables.json)。
- **转瞬即逝的幻影**解锁后，普通编队开局登记零库存幻影卡。夜莺首次及后续每次入场各追加两只，Y2 起每次追加三只。库存和同卡在场上限各三只。按[主人卡身份](../../../common/README.md)保留余量和冷却，主人缺席时隐藏手牌，已部署幻影独立留场。低地部署花费 5，零部署位，无需朝向，部署即开始 20 秒冷却。手撤无返费、无补牌。见[宿主与返费取证](../../../../research/evidence/b4-multi-target-medic-20261211/native.json)。
- **幻影**为 DEFAULT 地面 TOKEN，零基础阻挡、嘲讽 +1、禁疗、无行动。精二随主人等级有 3000 至 6000 HP，75 法抗，物理闪避 30%（Y3 为 40%）。首跳等待一秒，每秒按当时自身生命上限流失 3%，可致死。见[幻影天赋与属性](../../../../research/evidence/b4-multi-target-medic-20261211/tables.json)和 [Holder #553](../../../../research/evidence/b4-multi-target-medic-20261211/holder.json)。

## 取舍与未核实项

- 普通、法术护盾、圣域的 Attack_A／B／C 共用 [Attack 时序](../../../../research/evidence/b4-multi-target-medic-20261211/animation.json)，原长 90 帧，第 27 帧释放，按基础周期和攻速缩放。圣域按模式切换中断旧轮、重置新模式冷却，光环按接触刷新。未实机测帧。
- 法术护盾沿用群体替代行动的锁定与支付规则，失效目标不补选，不套用单体丢失退款。已交付屏障独立于原行动及夜莺；幻影周期按 LOSS 结算，不触发受击技力。
