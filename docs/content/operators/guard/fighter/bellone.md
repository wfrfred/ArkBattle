# 贝洛内（Bellone）

## 支持范围

- `char_4037_demetr`，斗士。支持各养成与潜能、普通攻击、双天赋、S1～S3 各等级、无模组及 `uniequip_002_demetr`（Y）三阶。S3 支持有卡和无卡的贝洛内，专属牵绊无独立手牌。
- [贝洛内 L4](../../../../../packages/battle/test/content/operators/guard/fighter/bellone.test.js) 验收手段竞争、弹道、部署闪避和清算链。半血攻速见[斗士备忘](README.md)。

## 关键机制与依据

- **家族手段**在每笔攻击伤害前施加。目标按来源分别累积并刷新 10 秒，同一目标的专属 DEF 最终减益只取最强。输出按目标本笔伤害前的已损生命比例线性放大，剩余 20% 时封顶。Y2 提高上限，Y3 同时加强每层减防。见 [Case 64](../../../../research/cases/64-fighter-threshold-and-bellone.md)。
- **街头直觉**每次入场从 80% 物理／法术闪避重新起算，逐秒降低 2 个百分点，至 40% 止。见 [Holder](../../../../research/evidence/fighter-20261211/holder.json)。
- **家主的余裕**（`skchr_demetr_1`）按攻击机会自动替代，本轮锁定同一目标，第 7、13 帧分别挂手段再计算伤害。普攻与清算近战均在第 10 帧攻击，各轮原长 24 帧。
- **军师的手段**（`skchr_demetr_2`）开场后扩大范围、增加攻速，第 10 帧向各目标发射独立的[追踪弹](../../../../../packages/battle/src/content/common/projectiles/single-target.ts) `projectile_chr_demetr_s2`。命中时若发射者已注销，使用发射时的攻击力，伤害来源为 null，手段分层和[击杀归属](../../../../architecture/resource.md#弹道发射者与击杀归属)仍保留发射者 Ref。手段上限提高至八层，满层派生标准停顿。技能结束或来源离场后，下次响应或 0.1 秒检查将多余层数压回五层，撤销停顿。见 [Prefab](../../../../research/evidence/fighter-20261211/prefabs.json) 和 [Case 64](../../../../research/cases/64-fighter-threshold-and-bellone.md)。
- **清算**（`skchr_demetr_3`）首跳和追击均在移动执行前以原部署格为中心重选 21 格内的普通地面敌人，按当时的低地部署许可、占格和正常仇恨确定落点。追击起跳需有合格目标。起跳后若无合格目标，则在自身当前格再部署。追击时增加攻击力和攻速，每轮独立抽样强化。攻击精英／领袖后 3 秒内队友击倒也可触发重选，另有连续两次 0.5 秒无攻击检查。见[移动动作](../../../../research/evidence/fighter-20261211/prefabs.json)和[释放前目标更新](../../../../research/cases/02-action-and-projectile-phases.md)。
- [自身重部署](../../../../architecture/deployment.md#特殊移动)使用 SELF 重建 Unit。选敌时仅在候选场地让出自己的有效牵绊，实际回原格前才撤除。追击与返程均要求低地近战格或全类型格，追击还检查普通地块条件。`beforeRedeploy` 仅为 SELF 登记新宿主的 `entered`。Core 在优先级 0 同步生命比例并清 SP，优先级 -1 的清算程序在返程时发布回位事件，出击时才[接续已付费激活](../../../../architecture/skill.md#接续-time-激活)。旧单位增益随旧身份结束。初始部署与外部移位沿用普通干员落格规则，外部移位不接续清算。普通到期或致命提交保 1 后进入短暂保护并返回，致命返程另禁疗和禁止受选，返程放宽高级地形许可。仅从外格返程时要求原格有自己的有效牵绊。核验失败或回位地点不可用时强制击倒。
- **牵绊**（`token_10065_demetr_dmtpos`）离开原格后在原格生成。该 TOKEN 为 DEVICE，占正文格，零费用、零部署位、无阻挡与攻击，具备无敌、孤立以及眩晕、冻结、寒冷和[睡眠免疫](../../../../research/evidence/core-abnormal-audit-20261209/enums.json)。牵绊沿用宿主的账户归属，允许无归属。按本轮首个单位和牵绊实例关联。连续追击移交期间由清算保留牵绊，新宿主接手后负责清理，重建或接续失败时由发起方清理。失锚后仍可追击，移至外格后若原格空闲则补建。回原格前或主人真正离场时清理。见 [Case 64 的回位与牵绊](../../../../research/cases/64-fighter-threshold-and-bellone.md)。

## 取舍与未核实项

- S2／S3 采用 5 帧未支付开场。出击与返程按绑定的 `Skill_3_ReStart_Begin` 原长 6 帧处理，未将另一段 End 动画的事件另算伤害。动作与受击的逐帧交错未实机验证。HP 比例同步走 [Adjustment](../../../../architecture/resource.md)，沿用其接收与提交规则。
- 首跳无目标且自身格也无法部署时，项目按取消激活并进入返程处理，避免保留尚未接续的清算。
- [平台离格判断](../../../../../packages/battle/src/content/common/effects/platform.ts)仅排除本次指定离场者，不覆盖地块状态。现有射击台没有离格消耗行为，验收以 SUPPORT 回调覆盖该判断和外部改图保留。
