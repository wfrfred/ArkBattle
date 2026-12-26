# 黍（Shu）

## 支持范围

- `char_2025_shu`，普通战斗的全部合法养成、双天赋、三技能及 GUA-X／Y（`uniequip_002_shu`、`uniequip_003_shu`）各三级。编队调用方通过 `createRosterEffects` 装配天有四时。
- [守护者共性与一级模组](README.md) · [个人 L4](../../../../../packages/battle/test/content/operators/defender/guardian/shu.test.js) · [技能与模组原表](../../../../research/evidence/b3-guardian-20261211/tables.json)

## 关键机制与依据

- **百谷长青**在普通治疗输出时播种，包含完全溢出的治疗。目标格和四邻中可部署或可步行的格子持续到本次部署结束。每格仅记一次，给予格上合格友方自然回复和标准物法庇护，含普通召唤物，排除 TRAP。X2／3 提升数值，X3 部署时只种脚下。见 [Holder 5360–5362](../../../../research/evidence/b3-guardian-20261211/holder.json)。
- **天有四时**在场统计八职业友方的基础职业，含本人。三种职业加生命上限，同职业三人加攻速。本账户集齐四张带 `sui` 的八职业卡后，另给本账户八职业友方卡攻击力，部署后每 4 秒尝试外部回复 1 SP。已有与后续入场者均须核对单位与来源卡归属，黍撤退后该贡献仍在。Y2／3 提升三项数值，黍在场且至少两项达标时再加一档攻击力。其中四岁一项以黍本人身上生效的[编队回技效果](../../../../research/evidence/b3-guardian-20261211/prefabs.json#L9056)为准。见 [Case 75](../../../../research/cases/75-guardian-healing-and-sown-tiles.md) 与[模组条件](../../../../research/evidence/b3-guardian-20261211/prefabs.json#L585)。
- **S1 化被草木**复用[急救](../../../../../packages/battle/src/content/operators/defender/guardian/first-aid.ts)，自身 X 模组含半血等号。近战 Attack_1 为 36 帧、治疗 Attack_2 为 39 帧，均第 16 帧释放。前者无动画缩放上限，后者上限为 1。见[组件](../../../../research/evidence/b3-guardian-20261211/prefabs.json)与[默认骨架](../../../../research/evidence/b3-guardian-20261211/animation.json)。
- **S2 嘉禾盈仓**开场 8 帧后提升攻击与阻挡，改为 x-1 内最低血线双疗，基础间隔增加 1.3 秒，随攻速变化，可被缴械。新旧田的回复与庇护同步放大，结束恢复底档。依据 `shu_s_2` 模板 5359 和 Skill_2_Attack 映射。
- **S3 离离枯荣**开场 5 帧。模式范围显示治疗区。近战只攻击自身阻挡者或本格敌人，不接受射程延伸，在[施放事件 4](../../../../research/cases/09-skill-mechanisms-and-requirements.md)用独立 Heal 选择器治疗 x-2 内最低血线伤员。无近战目标可单独锁定伤员治疗。两种形态共用攻击机会。见 [Holder 5351](../../../../research/evidence/b3-guardian-20261211/holder.json)。
- **临时监听与回传**在技能开始复制已有田格，技能期治疗另加目标格和四邻，包含禁播格。监听格有地面敌人时，范围友军含孤立者获得一档攻击和攻速。[免黍](../../../../../packages/battle/src/content/operators/defender/guardian/shu/s3/blink.ts)阻止新挂标，敌人仍计入监听。首次标记固定原格，之后换格达到曼哈顿阈值就尝试回原格心，途中可离开田地。回传时检查[标准传送免疫](../../../../architecture/semantics.md#传送免疫)和有效放逐。单独的标准免疫允许挂标，免黍同时提供标准免疫。空间消失时同步清除标记与田格接触。技能结束清监听和标记，永久田保留。见 [Case 75 的两个格子集合](../../../../research/cases/75-guardian-healing-and-sown-tiles.md#黍的两个格子集合)。

## 取舍与未核实项

- 沿用[二维与 Tick 政策](../../../../architecture/semantics.md#已确认的项目政策)，按 Tick 采样格接触和换格，同一 Tick 内经过多个格子的中间事件无法区分。收招以普攻恢复等待表达，S2 为 8 帧，S3 正面 15 帧、背面 5 帧。
- **同 Tick 消失再出现**时，[消失通知](../../../../architecture/presence.md#消失通知)先于再次出现。田格接触和[回传标记](../../../../research/evidence/b3-guardian-20261211/holder.json)各自订阅。免黍标记者仍需清除接触，离开田地的已标记者仍需清除标记。重新进入同一格可重新判定资格，单独在场传送仍按原标记判断回传。
- 回传原位写坐标，保留阻挡、路线和速度。用 [pull.remove](../../../../architecture/navigation.md#牵引的身份近停和结束) 近似禁止当时的牵引继续施力，相关结束回调可能提前。阻挡偏移仍可继续推进，偏移完成后的持续远距离阻挡未实机确认。
