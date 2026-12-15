# 引星棘刺

## 支持范围

普通战斗的普攻、天赋、三技能全等级、潜能与两套模组 `uniequip_002_thorn2`、`uniequip_003_thorn2` 全阶段。投瓶与特殊锚不生成召唤卡。详见[炼金师分支](README.md)、[分支验收](../../../../../packages/battle/test/content/operators/specialist/alchemist/alchemist.test.js)与[个体验收](../../../../../packages/battle/test/content/operators/specialist/alchemist/thorns-the-lodestar.test.js)。

## 关键机制与依据

依据 [Case 107](../../../../research/cases/107-alchemist-moving-fields-and-polygon.md)、[原表、Prefab、Holder 与动画归档](../../../../research/evidence/b7-alchemist-20261211/README.md)及[凸区域补核](../../../../research/evidence/convex-region-laser-20261212/README.md)。[参数](../../../../../packages/battle/src/content/operators/specialist/alchemist/thorns-the-lodestar/parameters.ts)按所选技能和模组读取实际黑板。

- 普攻对地空物理单攻，45 帧动作第 15 帧释放。装备三技能时常驻 3-9 范围，普攻改为第 21 帧。投瓶按分支快照结算，Y 仅放大技能缓存攻击力。X 计入友方在途瓶与特殊锚，围绕控制根不计入。
- [第一天赋](../../../../../packages/battle/src/content/operators/specialist/alchemist/thorns-the-lodestar/talent.ts)的攻击加成通过卡牌初始化生效。释放时范围内存在其他干员才延长本次技能场，含其他炼金师，排除召唤物和装置。投掷后资格改变不影响已有单元。
- [第二天赋](../../../../../packages/battle/src/content/operators/specialist/alchemist/thorns-the-lodestar/roads.ts)在开战建卡时按行列取连续可步行低地并集，包含不可部署格。部署后按双方地空受选资格提供攻速变化，位于这些格时再加一份。Y 二、三级部署向正前最远有效格投放[特殊锚](../../../../../packages/battle/src/content/operators/specialist/alchemist/thorns-the-lodestar/anchor.ts)，半秒后锚点九宫格与道路共享额外一份。撤退即停光环，已关联的锚保留至最后一个区域消失。重部署按新来源身份独立关联。
- [一技能](../../../../../packages/battle/src/content/operators/specialist/alchemist/thorns-the-lodestar/s1.ts)自动替代普攻，按生命比例由低到高、同值最新部署选友方干员或召唤物，满血也可选。第 18 帧向根格投掷，释放前失去目标按替代攻击政策返还。每个九宫格单元独立加算地空友方防御和自然回复。
- [二技能](../../../../../packages/battle/src/content/operators/specialist/alchemist/thorns-the-lodestar/s2.ts)手动，第 17 帧按地面敌人根格或正前最远有效格投掷。落地后沿远离发射根格方向移动，半径随时间线性增长，基础时间耗尽后保留最终区域。地面友方获得自然回复，地面敌人的固定回复、生命比例回复和普通治疗各按场独立乘算。每次接触首次 0.9 秒、此后每秒一次法伤，离开清除，重入重新计时。
- [三技能](../../../../../packages/battle/src/content/operators/specialist/alchemist/thorns-the-lodestar/s3.ts)手动，按有效阻挡容量升序、同值最新部署选真实干员，锁定格心。第 21 帧投出短命点瓶，每次施法另建一个[围绕区域](../../../../../packages/battle/src/content/operators/specialist/alchemist/thorns-the-lodestar/polygon.ts)，纳入本次部署的有效 Y 锚。半秒后首击，随后每秒按区域年龄增长。每脉冲先施加一秒攻击、防御、法抗最终倍率降低，再结算法伤。重叠场独立伤害，三项削弱由攻击降幅绝对值最大的同一实例提供。地空目标按实际命中形状与闭域相交，另并入区域内合格友方正在阻挡的敌人，逐目标去重。
- 二、三技能动作结束即可恢复技力。伤害采用 BUFF／NONE，无实时来源或攻击轮命中样本，保留施法者击杀归属。已释放场在本人退场后继续推进。

## 取舍与未核实项

采用 30 Hz 逻辑时钟与二维根格，逐 Tick 检查接触，忽略视觉挂点、扫描节流和帧内差异。围绕采用点、全宽 0.65 的平端矩形或外扩 0.325 的切角凸包。单点按数学闭点处理，客户端单点粗选范围、物理容差与 XLua 路径未实机确认。离开时撤销所属脉冲减益，重入等下一次场脉冲。
