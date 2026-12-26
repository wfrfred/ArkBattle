# 耀骑士临光

## 支持范围

- `char_1014_nearl2`，支持合法养成、双天赋、S1–3、专属召唤物耀阳、无模组及 DRE-X「耀阳锋刃」`uniequip_002_nearl2`、DRE-Y「“骑士家族”」`uniequip_003_nearl2` 一至三级。
- [个人与召唤物验收](../../../../../packages/battle/test/content/operators/guard/dreadnought/nearl-the-radiant-knight.test.js) · [分支验收](README.md#分支验收)

## 关键机制与依据

- **接力**以本次成功部署记录为界，只在本账户历史中向前取最近的普通干员卡，跳过 TOKEN 和 TRAP，读取卡上固定的 `kazimierz` 归属。前人退场和后续部署不改变本轮结论。无卡预置不产生记录。耀阳出生时另取本账户最新的普通干员记录，可由临光本人接力。[Case 24](../../../../research/cases/24-deployment-cost-and-supply.md#上一名部署者与在场时间)
- **不畏苦暗**（天赋 1）在入场时对 `x-5` 内全部可选地面敌人造成真伤和眩晕。接力追加同倍率伤害，每个目标只施加一次眩晕。Y 在优先级 0 竞争，Y2/3 成功复生后按天赋键 11 再触发，沿用本次入场的接力资格。Y3 两种触发均为 100% 攻击力、眩晕 4 秒。[Case 61](../../../../research/cases/61-dreadnought-block-and-sword.md)
- **破晓**（天赋 2）按 `def_penetrate` 提供物理比例穿透，X2/3 替换参数，真伤无需减防。[干员资料](https://prts.wiki/w/耀骑士临光)
- **灿焰长刃**（`skchr_nearl2_1`）自动开启后常驻，增加攻击与攻速，使用 `2-2`，可攻击正前方两格。
- **逐夜烁光**（`skchr_nearl2_2`）卡片占用 0 部署位，费用、库存和落格检查照常。入场先加攻和计次盾，再触发天赋。盾独立计数，仅成功 BLOCKED 正值 HP 伤害时消耗。到期[强制撤退并返费](../../../../../packages/battle/src/content/operators/common/forced-retreat.ts)。回收前应用本轮再部署倍率，接力为 1，否则为 1.25，回收后撤销。提前撤退与击倒保留各自退场原因。[Case 61](../../../../research/cases/61-dreadnought-block-and-sword.md) · [抵挡政策](../../../../architecture/effect.md)
- **耀阳颔首**（`skchr_nearl2_3`）先增攻防、切换至 `2-1`，再尝试召唤。无格时技能仍生效。每次释放只对当前由自己或本次耀阳阻挡的目标打真伤，其他目标受物理伤害。第三者阻挡仍能触发 X。[伤害模板](../../../../research/evidence/dreadnought-block-and-sword-20261211/bindings.json)
- **耀阳**（`token_10019_nearl2_sword`）在可部署的四邻空地中优先选可选地面敌人中点所在格，按最高仇恨择优。无敌时按前、后、左、右。技能同步生成 TOKEN，零费零位，挡二，可被击倒，无普攻。禁选治疗，两项自然回复最终倍率为零。技能结束或主人离场时清理，击倒后本轮不补召。[Case 61](../../../../research/cases/61-dreadnought-block-and-sword.md) · [耀阳资料](https://prts.wiki/w/耀阳)
- **耀阳入场**（`sktok_nearl2_3`）技能等级随主人，在剑的 `x-5` 内造成真伤，每个目标眩晕一次，持续 3 秒。启动时按「技能倍率 × 临光当前攻击力 ÷ 耀阳当前攻击力」固定本轮首段倍率，剑攻为零时保留技能原倍率。首段逐目标读取耀阳当前攻击力，接力段另取临光当时的攻击力乘技能原倍率。两段的伤害、击杀和 TOKEN 的 X 均归耀阳。属性随主人精英阶段与等级，独立按潜能 1、信赖 0 解析。[借攻与来源](../../../../research/cases/61-dreadnought-block-and-sword.md#耀阳的落格与出生伤害)
- 普通与 S2 绑定 Attack_Loop，S1 绑定 Skill_1_Loop，S3 由 EmptyAnimatedAbility 绑定 Skill_3。正文均为 45 帧，分别在第 13、14、15 帧释放。入场脉冲独立结算。[Case 07](../../../../research/cases/07-action-timing-and-animation.md)

## 取舍与未核实项

- 采用项目入场阶段和固定 Tick，未模拟出生动画帧内的受选竞态。S3 伤害类型在释放时确定，按 EmptyAnimatedAbility 保留攻击轮命中上下文，不额外抽物理命中率。[Case 38](../../../../research/cases/38-damage-classification-and-permissions.md)
- S2 早撤与击倒罚时依据静态收尾顺序推导。耀阳有敌格同仇恨细序未实测，使用项目普通仇恨的确定性平局顺序。剑随主人离场，未扩展主人已离场后的卡片借攻分支。[Case 61](../../../../research/cases/61-dreadnought-block-and-sword.md)
