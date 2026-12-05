# 拉普兰德

## 支持范围

- 接入 `char_140_whitew` 的两个技能、天赋及 `uniequip_002_whitew`（LOR-X）三个阶段，提供标准编队装配。
- 普通领主攻击优先自身阻挡目标；其余目标按普通范围和仇恨选择，可对空、使用 0.8 远攻倍率。

## 关键机制与依据

- 固定原表 `character_table.json`、`skill_table.json` 和 [PRTS 干员资料](https://prts.wiki/w/拉普兰德) 确认两个技能均为攻击回复、自动发动。S1 永续增加攻击力并获得物理闪避（原文描述的「抵挡」实际为闪避），归档的 `skchr_whitew_1` 直接绑定 `evade_physical` 模板。S1 的伤害接收 Effect 绑定 Activation，技能结束时同步清理。
- S2 持续 15／17／20 秒，增加攻击力，攻击变为法术、至多选择两个不同目标、免除通常远攻倍率惩罚。[归档资源](../../../../research/evidence/resource-mechanisms-20261114/damage/dynamic-classification.json) 对 Default 与 S2 的 Attack/Combat 均记录独立组件。伤害类型与倍率在攻击绑定时确定，不靠来源伤害 Hook 将所有物理伤害改为法术。
- 天赋精一、精二的沉默为 1／5 秒，潜能 5 加 1 秒；模组二级起提升至 6 秒（潜能 5 为 7 秒）。`battle_equip_table.json` 的升级天赋键仍为 `1`，二／三级额外提供接收倍率 1.04／1.08。其 `whitew_equip_1_2_p2`、`whitew_equip_1_3_p2` 直接绑定独立沉默与 `weak[limit]`（[归档配置](../../../../research/evidence/reception-stages-20261115/content/resource-search.json)、[伤害分类研究](../../../../research/cases/38-damage-classification-and-permissions.md)）；脆弱依标准最高强度竞争，不受单独沉默免疫影响。两者在命中时安装并独立计时，不以施加者或技能生命周期为依赖。按照 [Case 27](../../../../research/cases/27-attack-additions-and-damage-events.md) 已确认的普通 activeBuffs 前置顺序处理；沉默及脆弱不属于 [自动可抵抗状态](https://prts.wiki/w/异常效果#自动可状态抵抗)。
- LOR-X 一级起的附伤模板 `whitew_e_002_tr` 与霜叶的 `frostl_e_002_tr` 在 `buff_template_data.json` 中除身份外完全一致，均从来源伤害公式事件产生 0.1 攻击力的独立 ADDITION 法术伤害，无 NORMAL 过滤。沿用[附伤研究](../../../../research/evidence/resource-mechanisms-20261114/damage/addition-reception/README.md)的独立结算规则，与霜叶共享领主分支的附伤实现；不受远攻倍率影响，S2 法术主伤害期间仍会触发。来源已经移除的弹道按通常无来源结算规则不再触发来源公式 Hook。

## 取舍与未核实项

- 从仓库配套模型 manifest 读取攻击时序 Attack 40F/18F、Combat 35F/14F、Skill 40F/17F（总长/释放）。普通近远攻击及 S2 按当前分支已确认的阻挡优先规则，绑定首个自身阻挡者时直接输出，否则使用追踪弹道；弹速沿用领主基线，不涉及挂点。S2 的具体弹道配置未有直接归档字段证据。
- S1 按纯属性／接收效果技能处理，不重置普通攻击。S2 根据 Default/S2 的独立模式配置沿用领主已有模式切换策略：取消尚存的旧攻击执行、清理普通攻击冷却；已经释放的弹道不因技能或来源退场被移除，保留其伤害类别与倍率，攻击力按领主既有命中契约读取当前值或释放快照。S1 资源中的 `_resetCdStrategy=1` 广见于一般 Buff 与普通攻击；S2 未取得实际重置字段及枚举解释，因此以上重置策略是项目转译取舍，不是对该干员原生精确切换帧的断言。
