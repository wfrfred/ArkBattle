# 克莱门莎（Clementia）

## 支持范围

[本源近卫](README.md) `char_4231_clemnt`。普通战斗支持全部合法养成、潜能与天赋候选，冲蚀、风暴潮、与海为敌各 1～10 级。本版没有模组、编队效果或额外部署牌。放逐舱、漩涡和舰船轰炸都是弹道。

[参数与装配](../../../../../packages/battle/src/content/operators/guard/primal-guard/clementia/unit.ts) · [个人验收](../../../../../packages/battle/test/content/operators/guard/primal-guard/clementia.test.js) · [原表](../../../../research/evidence/b3-primal-guard-20261211/tables.json) · [动画](../../../../research/evidence/b3-primal-guard-20261211/char_4231_clemnt-animation.json)

## 关键机制与依据

- **生死定夺**在来源公式轮到天赋时读取[当前伤害类型](../../../../architecture/resource.md#固定-request-与当前工作值)，仅物理伤害掷骰。有效防御严格小于装配基值时取 `prob_special`，否则取 `prob_normal`。成功乘防前攻击倍率。溅射、漩涡和舰船物理段都各自判定。[Holder #6406](../../../../research/evidence/b3-primal-guard-20261211/holder.json)
- **习得性防御**在接收物理、法术伤害时检查攻击者。实际阻挡该来源，或来源身体所在格相对部署朝向点积非负（含侧线与同格），按普通或 `seamonster` 比例减伤。[Holder #6405](../../../../research/evidence/b3-primal-guard-20261211/holder.json)
- **冲蚀**（`skchr_clemnt_1`）攻回复用普攻机会，36 帧、第 11 帧释放。释放前失去唯一目标按[替代攻击](../../../../../packages/battle/src/content/common/actions/replacement.ts)退费。S2、S3 形态攻击保持部署朝向。仅替代击和 S3 形态攻击按[本笔结算](../../../../../packages/battle/src/content/common/actions/damage.ts)的最终物理正接收量折算侵蚀，保留超出实际扣血的部分，随后独立过元素抗性和恢复限制。[Case 72](../../../../research/cases/72-primguard-transport-and-retaliation.md#从实际伤害派生元素损伤)
- **风暴潮**（`skchr_clemnt_2`）手动自回，18 帧起手后切到 4-1 并加攻速。开场第 7 帧的动画事件不出伤。形态攻击按 36 帧、第 12 帧释放缩放，锁定主目标至释放前，主目标死亡清冷却。释放时按其当前位置补选半径 1.1 内最多四个其他地面目标。主伤 NORMAL、副伤 SPLASH 共用物理命中样本，分别结算防御。[组件](../../../../research/evidence/b3-primal-guard-20261211/prefabs.json) · [Case 72](../../../../research/cases/72-primguard-transport-and-retaliation.md#克莱门莎的放逐舱)
- **放逐舱**沿部署方向每秒两格、最多 1.5 秒。用 1.1×1.1 区域捕获可选的地面步行敌人，累计最多 15 人、重量 8。捕获前排除私有自缚、放逐免疫、[传送免疫](../../../../architecture/semantics.md#传送免疫)和已知巨型领袖。乘员保持在场，失去空间存在或到舱格不可达即解放，否则仅在落后时跟进。停舱解除放逐与最长 10 秒的强制缴械。[碰撞体](../../../../research/evidence/b3-primal-guard-20261211/colliders.json) · [可达代价](../../../../research/cases/78-yu-firewall-and-teleport.md) · [坐标更新](../../../../architecture/gaps.md#12-更新已有-unit-的世界坐标已落地)
- **漩涡**在实际停点覆盖半径 1.5 的地空敌人。每次入圈独立计时，立即减速，每满一秒先固定侵蚀再读实时攻击力打物理。侵蚀被拒仍出物伤。离圈、形态结束或来源离场清理。[Holder #6397～6400](../../../../research/evidence/b3-primal-guard-20261211/holder.json)
- **与海为敌**（`skchr_clemnt_3`）手动自回，6 帧起手。3-2 范围内阻挡优先选三名地面目标，36 帧、第 13 帧释放，共享物理命中，普通攻击不耗弹。全场地面敌人侵蚀爆发开始时获得一秒来源标记。每 Tick 尝试最近目标，跳过本源已打标者与同型弹道占格。成功发射才扣弹并检查耗尽，可主动弃弹。[实际选择器与弹药计数](../../../../research/evidence/b3-primal-guard-20261211/prefabs.json)
- **舰船轰炸**锁定发射时的目标格，3.5 秒内第 1、2、3 秒重新按 `x-5` 十字命中体选择全体地面敌人。每人先物理 NORMAL/MELEE 再元素 HP NORMAL/NONE，前段被挡仍执行后段。物理段不附侵蚀。炮击与漩涡都不继承普通攻击轮命中。已发炮击可跨技能结束，来源失效则终止。[Holder #6401～6404](../../../../research/evidence/b3-primal-guard-20261211/holder.json)

## 取舍与未核实项

- S2 副倍率采用 [Case 72](../../../../research/cases/72-primguard-transport-and-retaliation.md) 的实际黑板合并路径，专三主副均为 2.5 倍，与 [PRTS 备注](https://prts.wiki/w/克莱门莎)有差异。未做实机伤害测量。
- 按[项目空间与时序政策](../../../../architecture/semantics.md#已确认的项目政策)逐 Tick 采样。舱在距前方格边 0.4 格加 0.02 容差内检查步行通行、封边、高台与地穴，取本次采样位置停下。边界停点未经实机逐帧比对。
- 现有分类没有独立的巨型领袖身份。仅按 [Case 109](../../../../research/cases/109-stronghold-enemy-mechanism-contracts.md) 已证的 `enemy_9021_acduml` 排除，不以领袖等级或碰撞体尺寸推断。其他巨型领袖接入时需补充身份依据。
