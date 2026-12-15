# 帕拉斯

## 支持范围

- `char_485_pallas`，全部合法精英、等级、潜能、信赖、三技能及专精，INS-X（`uniequip_002_pallas`）、INS-Y（`uniequip_003_pallas`）各 1～3 阶。无专属召唤物、编队效果或其他战斗模组。
- [教官共性与部署](README.md)沿用普通近战阻挡优先。X 将特性倍率从 1.2 替换为 1.3，Y 追加高台许可，保留地面近战攻击。
- 验收见[教官分支](../../../../../packages/battle/test/content/operators/guard/instructor/instructor.test.js)及[帕拉斯场景](../../../../../packages/battle/test/content/operators/guard/instructor/pallas.test.js)。[当前配置与组件](../../../../research/evidence/instructor-20261211/README.md)及 [Case 69](../../../../research/cases/69-instructor-pallas.md)给出绑定和行为依据。

## 关键机制与依据

- **英雄的诞生**。精一开始，全场入场光环按组织标签 `minos` 选择友方，含本人。接收者生命比例严格高于 80% 时获得攻击力精力充沛，X 二、三阶改为高于 50% 并提高数值。天赋键 1 和 S3 都读取各自的 `peak_performance` 黑板，独立采样并参加[标准属性竞争](../../../../architecture/effect.md)，仅较高攻击力生效。
- **女神的振奋**。精二开始，每笔普通 HP 伤害输出触发 `pallas_t_2`，无普攻、暴击、攻击途径或实际扣血要求。按部署朝向在 `1-1` 选自身格与前格的合格友方，地空均可，不限地块高度与职业。保留友方禁选和禁疗选择，锁定后用黑板固定值逐名普通治疗。来源被禁疗仍可治疗他人。见 [Holder](../../../../research/evidence/instructor-20261211/holder.json) 和 [Case 33](../../../../research/cases/33-targeting-and-targetable-pipeline.md)。
- **INS-Y 二、三阶**。替换局部回复数额（潜五另加 5）。`pallas_e_t_2[mark]` 入场光环包含本人，其他对象按米诺斯与治疗资格附着。每笔输出再用 `pallas_e_t_2[trigger]` 查找全场标记，独立回复，不与局部名单去重。目标闪避或抵挡均不回滚已经触发的治疗。
- **S1 胜利的连击**。攻回自动替代，锁定同一目标，共用支付、命中和释放。首击后 0.1 秒按原身份再输出一次。MultiMeleeAttack 没有独立选择器，首段释放前失去存活目标时取消、清冷却并返还已付 SP，首击击倒后不补选、不退款。依据 [ReplacementSkill 和攻击组件](../../../../research/evidence/instructor-20261211/prefabs.json)。
- **S2 信念的长鞭**。自回手动，无目标亦可开启。自身增攻，`ability_range_forward_extend` 临时前伸一格。单体攻击按轮命中许可和 `attack@buff_prob` 在主伤前尝试安装可抵抗的标准眩晕，目标的物理闪避独立判定。
- **S3 英勇的祝福**。自回手动，无需敌人，支付前开场 15 帧。自身增攻，启动锁定最多三名敌人，各笔依序读取当前生命和来源攻击力。接触光环另用 `1-1`，限八基础职业，非本人在接触时检查实际根格 LOWLAND。合格者以同来源高优先级 stop 暂停帕拉斯自己的祝福，离开即归还。按 Card 或无卡时的 Unit 分区。防御与阻挡始终随祝福，只有精力充沛要求生命严格高于 80%。见 [Case 69 的前格比较](../../../../research/cases/69-instructor-pallas.md#一格内的两种作用)。

## 取舍与未核实项

- [动画证据](../../../../research/evidence/instructor-20261211/animation.json)中各攻击为 40 帧，普攻及 S1 第 14 帧、S2 和 S3 第 15 帧释放。按[项目行动时钟](../../../../architecture/action.md)采样缩放，S1 首段无缩放上限，后继固定相隔 3 Tick。模式切换取消旧执行、清新模式冷却，S3 结束动画不另设施法。
- 采用[公共光环](../../../../architecture/effect.md#8-aura-的支持边界)时序，血线在生效时及每 3 Tick 检查。治疗选择与接收沿[资源契约](../../../../architecture/resource.md)分开，生命流失不产生原生普通出伤触发，见 [Case 11](../../../../research/cases/11-damage-apply-and-hp-application.md)。未做客户端逐帧动态复现。
