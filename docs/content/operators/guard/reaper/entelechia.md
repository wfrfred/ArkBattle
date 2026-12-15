# 隐德来希（Entelechia）

## 支持范围

- `char_4010_etlchi` 普通战斗全部合法养成、潜能、三技能各等级、双天赋、REA-X／Y（`uniequip_002_etlchi`、`uniequip_003_etlchi`）各三级及 S3 心烛 `enemy_5601_entlec`。按当前角色、技能、装备和范围表[解析](../../../../../packages/battle/src/content/operators/guard/reaper/entelechia/parameters.ts)，[证据批次](../../../../research/evidence/reaper-20261211/README.md)留有原表投影。
- 走普通 Card 部署。隐藏天赋 3 的 DeckTakeExtraEnemyTalent 提供 S3 专属敌人资料，心烛由技能创建，无额外卡牌或编队增益。
- 验收见[收割者 L3](../../../../../packages/battle/test/content/operators/guard/reaper/reaper.test.js)和[隐德来希 L4](../../../../../packages/battle/test/content/operators/guard/reaper/entelechia.test.js)。

## 关键机制与依据

- [分支特性](README.md)接受本人非 BUFF 的 HP 伤害输出。S1、S2、S3 每笔分别参与计数。X1 提高单笔回复，Y1 的周期计数随 S3 有效范围改变。
- 萃血在输出阶段给活目标挂每秒一次的有源 BUFF 法伤。首跳等待一秒，按 Card 身份分组，无卡时按单位实例。重挂续期保留首次样本和相位。独立 DOT 可在来源离场后持续，保留击杀归属。Y2／3 加强 DOT 和偷取，任一本人 DOT 生效时按当前生命上限自然回复，同名派生项不叠加，随各自 DOT 停用或终结撤销。[分组依据](../../../../research/cases/01-buff-installation-and-parent-scope.md) · [固定伤害的计算事件](../../../../research/cases/11-damage-apply-and-hp-application.md)
- 萃血在目标接收后的来源 settling 才偷生命上限，抵挡、失手可以挂 DOT 和触发特性，但不会偷取。逐目标累计并参加[标准偷取竞争](../../../../research/cases/59-viviana.md)，自身总收益独立封顶。目标离场不回扣，来源离场清除对应减益。TRAP、心烛标记和[当前有效的次数生命](../../../../../packages/battle/src/content/common/effects/hit-count.ts)只排除偷取。模式结束后同一敌人可再次被偷取。
- 重盈入场预装标准不死，每次部署在生命比例首次采样到 ≤25% 时按当前生命上限普通自疗，移除本次预装的不死，获得物理接收减伤。X2／3 加强回复和减伤。致命伤先保留 1 HP。[HpRatioToggleChecker](../../../../research/evidence/reaper-20261211/prefabs.json) · [治疗与减伤模板](../../../../research/evidence/reaper-20261211/holder.json)
- S1 玫影觅迹使用双段替代普攻，两次释放各自重选，均可偷取，回复共用短窗。普攻与技能的释放绑定见[动画](../../../../research/evidence/reaper-20261211/animation.json)及[实际组件](../../../../research/evidence/reaper-20261211/prefabs.json)。
- S2 绯红壁合即时切换停攻模式，本人强制缴械。本人和开技时最近部署的合格低地友方各携一把血镰，只接受八职业和 TOKEN，排己及普通禁选，离场不补。首等及周期均为 0.5 秒，在宿主当前九格内按干员实时攻击力独立造成物理伤害。宿主飞行阻挡时增选空中目标，交叠区可吃两笔，无普通攻击轮。[Case 71](../../../../research/cases/71-reaper-heartcandle.md)
- S3 灵与欲的惜别开场结束支付并提升攻击、攻速和范围，一次选取当前 HP 最高的至多三名范围内普通地面敌人，排除 TOKEN、TRAP。每名原敌绑定一枚中立心烛，按先近原敌再近干员选格，格心双轴各随机偏移 ±0.35。出生复制原敌当前 HP 的 60% 为满生命，并取当时有效双防。心烛禁选、无攻击、不可阻挡或强制移动，不能进蓝门。原敌结束清除对应心烛，技能结束或干员离场清全场标记心烛。
- [S3 群攻](../../../../../packages/battle/src/content/operators/guard/reaper/entelechia/s3.ts) 在起手和每次释放时先取分支标准目标，再追加当前攻击范围内存活、逻辑在场、类别为 DEFAULT 的中立地面心烛，按单位引用去重。心烛按标记识别，忽略普通禁选和召唤者归属，仅有心烛时也能起手。
- 心烛仅允许带干员标记的来源造成 HP／EP 伤害，非 BUFF 伤害下限为当前来源攻击的 35%。在接收时同步转发正工作值，残血不截断，DOT 同样转发。原敌独立接收无源真实伤害，击杀归心烛，不回受击技力。从首个接收 Hook 开始固定数值并禁止 MISS／BLOCKED，保留原敌无敌及生命提交机制。[转伤时点](../../../../research/cases/71-reaper-heartcandle.md) · [权限](../../../../research/cases/38-damage-classification-and-permissions.md) · [归属](../../../../research/cases/39-death-attribution-and-attribute-ranges.md)

## 取舍与未核实项

- 30 Hz 时序按[通用缩放](../../../../research/cases/07-action-timing-and-animation.md)及项目 ±1～2 Tick 政策。普攻和 S1 为 40 帧、12 帧释放，续段固定紧随实际释放 1 Tick，不随减攻速拉长。S3 开场 10 帧，两套循环同为 40 帧、14 帧释放。结束视觉动画不额外占时。心烛是独立的中立单位，命中圆半径为 0.2 格，使用项目随机序列。
- 心烛另有只针对 `ironmn_pile3_t_2` 的清除监听（[Holder 5420](../../../../research/evidence/reaper-20261211/holder.json)）。当前没有对应内容生产该效果，待其接入后按实际身份对齐。
