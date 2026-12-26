# 伺夜

## 支持范围

- `char_427_vigil` 与专属援军 `token_10028_vigil_wolf`，支持合法精英、等级、潜能、信赖、S1～S3 各级、无模组及 TAC-X（`uniequip_002_vigil`）和 TAC-Y（`uniequip_003_vigil`）各三级。狼群按主人精英与等级读取自己的属性，S3 同步主人技能等级。
- [个体验收](../../../../../packages/battle/test/content/operators/vanguard/tactician/vigil.test.js)覆盖狼影、两种模组升级和三个技能。[分支验收](../../../../../packages/battle/test/content/operators/vanguard/tactician/tactician.test.js)覆盖选点、召回和一级模组。

## 关键机制与依据

- **狼群领袖**。伺夜每次部署将原狼群卡的库存重设为 1，按[战术家规则](README.md)在攻击范围内选合法低地。狼群共用一格、一条生命和一次普攻选敌，不能被普通治疗选取。初始两影，每影贡献一挡和一次同目标近战物伤。按天赋 `interval` 周期补一影，上限三影。狼群优先攻击自身阻挡的目标，再从本格地面目标补选。见[狼群](https://prts.wiki/index.php?oldid=406212)及 `vigil_wolf_t_1_enhance[trigger]`、`[damage]`。
- **致命伤与归点**。多影时，普通伤判与[流失的事件 41](../../../../research/cases/11-damage-apply-and-hp-application.md)均在成功取消致命伤害后消耗一影、回满生命。流失不触发常规闪避与 TAC-X 减伤。末影归零或手撤时整群转回原格战术点，保留实例和占格，经过一轮刷新等待以一影复苏。主人离场则一并清除。依据 [Case 55 §4](../../../../research/cases/55-tactician-support-and-copy.md) 和[伤判模板](../../../../research/evidence/tactician-support-and-copy-20261211/tables.json)。
- **狼群天性与模组**。精二后伺夜和狼群攻击该狼群阻挡的敌人时，各自在物理公式中读取 `def_penetrate_fixed`。Y2/3 的 `11_root` 与 `11` 分别读取偷取量和上限，按实际伤害来源在 `hp.decrease.settling` 处理尚未取消的伤害并偷防，目标侧取最强减益。X2/3 初始三影，每次多影抵消致命伤害后独立获得一层限时物理闪避。见[伺夜](https://prts.wiki/index.php?oldid=446408)、[实际绑定](../../../../research/evidence/tactician-support-and-copy-20261211/bindings.json)。
- **S1 领袖的呼唤**。有己方狼群或战术点时自动施放，立即获得 7 DP。点态复苏一影并重启周期，活态未满时补一影且保留周期，满影时回满生命。依据 `skchr_vigil_1`、`vigil_s_1[enhance]` 和 `vigil_wolf_s_1[enhance]`。
- **S2 领袖的馈赠**。狼群存在且未持有强化时自动施放，立即获得 2 DP。狼群下一次对目标施法时按自身生命上限治疗一次，本轮每影物伤获得倍率，击倒该目标另得 1 DP。已使用的强化随本轮行动结束清除。依据 `skchr_vigil_2`、`vigil_wolf_s_2` 和 `vigil_wolf_s_2[mark_finish]`。
- **S3 领袖的尊严**。手动启动，15 秒内按 `interval` 逐次产费。伺夜同次释放三发追踪弹。[每发命中](../../../../research/cases/27-attack-additions-and-damage-events.md)先由 `vigil_s_3[buff]` 检查己方狼群阻挡，符合时先结算远程法伤，再对仍存活的目标结算物伤。法伤也享受特性倍率。
- **狼群 S3**。近战附件 `vigil_wolf_s_3` 一次检查技能标记和自身阻挡，按当时影数逐笔施加 `vigil_wolf_s_3[damage]`。随后结算近战主物伤，再由 `ON_ABILITY_CAST_ON_TARGET` 触发剩余额外狼影的物伤。见[近战调用顺序](../../../../research/evidence/pioneer-context-20261211/vulpis-native.json)（#64589）和[伤害模板](../../../../research/evidence/tactician-support-and-copy-20261211/tables.json)。双方附段各按自己的倍率读取伺夜当前攻击力，狼群保留近战来源。各自沿用所属物理轮的[命中样本](../../../../research/cases/38-damage-classification-and-permissions.md)。
- **时序**。普通形象伺夜首次起手 1T，主段 30T、第 8T 发射 `projectile_chr_vigil`。狼群主段 38T、第 14T 施法。S1/S2 为独立 30T 动作，`AnimatedActionToOwnerAbility` 在开始时授予效果。S3 开场 1T，每次激活从 A 开始，按 A、B、C 顺序循环。每次成功起手推进一次并上报本轮分支，三个主段均为 30T。`MultiRangedAttack` 的 `additionalTimes=2`、`triggerDelta=0` 且不逐发等事件，第 1T 同发 `projectile_chr_vigil_s3_1/2/3`。伺夜普攻及 S3 的 [ThreePart](../../../../research/cases/07-action-timing-and-animation.md) 按整轮攻击周期缩放，无额外上下限。四种弹道速度均为每秒 10 格。

## 取舍与未核实项

- 按[项目时序](../../../../architecture/action.md)处理动作缩放和弹道，S3 保留小数产费周期，按最近 Tick 到期，正常结束结清当期。未逐帧复现视觉挂点与同帧竞态。
- [弹道主伤](../../../../research/cases/18-projectile-source-and-target-lifecycles.md)在前置法伤后重读原来源。仍可读取时（含 ENDING）保留身份与当前攻击力，注销后用发射时攻击力和空来源。前置法伤只在原主人 ACTIVE 时尝试，未核实原生退场清理期间的附件保留窗口。
- 狼影数与增长时钟作为狼群固有状态保留。点态等待按天赋和社区资料的总时长计算，未另加 ReBorn 动画延迟。手撤走共享生命调整，不将任意生命调整视为可耗影的伤害。
- S2 的选点条件按 `TokenOrHostSelector` 排除已有强化的实例，点态保留未消费的强化。S3 狼群按主人当前激活状态判断，未单独模拟原生标记向中途入场援军传播的帧差。
