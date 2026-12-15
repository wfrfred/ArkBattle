# 夕

## 支持范围

- `char_2015_dusk` 普通战斗全部合法养成、潜能，三技能 1–10 级、两天赋、小自在、SPC-X/Y 和 ISW-α（`uniequip_002_dusk` 至 `uniequip_004_dusk`）三级面板。
- [分支契约](README.md) · [夕验收](../../../../../packages/battle/test/content/operators/caster/splash-caster/dusk.test.js) · [Case 91](../../../../research/cases/91-dusk-freeling-and-santalla-ice.md)

## 关键机制与依据

- 普攻和工笔入化均按 86 帧动作第 31 帧释放，优先处理仍合格的原主目标。半径从 1.1 增至 1.7，强化攻击按等级储存 1–3 次，释放前丢失唯一锁定按公共替代规则退款。[能力绑定](../../../../research/evidence/b5-splash-caster-20261211/prefabs.json)
- 泼墨淋漓可空开，固定范围 `3-3`，15 帧前摇，锁定全量地空名单，每人一笔，同轮共享命中。来源输出阶段逐人读取实时生命比例，严格低于一半时增伤。
- 写意胜形可空开，范围 `3-15`，基础间隔乘 1.4，103 帧动作第 35 帧释放。优先未被阻挡者，半径 1.7。只有主目标格触发生成或续命。[时序](../../../../research/evidence/b5-splash-caster-20261211/animation.json) · [范围](../../../../research/evidence/b5-splash-caster-20261211/ranges.json)
- 化境按本次部署归属击杀累计每层 2% 攻击，精二起小自在击杀计入同组。X 扩展默认范围，二、三级提高层数上限。点睛在精二首次成功释放、伤害前消费，即使落点不可用也消耗。Y 各级减费 8，二级起按主格、前、后、左、右找至多两格。[原表](../../../../research/evidence/b5-splash-caster-20261211/tables.json)
- 小自在 `token_10015_dusk_drgn` 通过隐藏卡免费占用近战格，不占部署人口，可撤、禁疗、挡二。地面法术单攻优先自身阻挡者，30 帧动作第 13 帧释放，无最大缩放限制。Y 二、三级强化面板，每只每 2.5/1.5 秒尝试给夕外部回复 1 SP，遵守阻回。25 秒退出，主人离场一并回收。[天赋与计时](../../../../research/evidence/b5-splash-caster-20261211/holder.json)
- S3 主格同种存活实例按当前最大生命请求一次治疗，绕过禁疗选敌，再将原退出期限续至 25 秒。保持身份、阻挡和回技相位。[续命路径](../../../../research/evidence/b5-splash-caster-20261211/native.json)

## 取舍与未核实项

- S2 的 5/40/30 帧通道动画不驱动伤害。点睛使用本轮首个按仇恨锁定的目标格。技能临时范围结束后恢复含 X 模组的默认范围。
- 小自在信赖表只有全零加成的第 50 帧，固定读取此帧。ISW-α 仅使用普通面板，集成战略专属多中心、抵挡、额外伤害、重生和友军点睛留在模式范围之外。[证据索引](../../../../research/evidence/b5-splash-caster-20261211/README.md)
