# 重剑手的伤害、受击治疗与捕网

国服 Windows 静态配置于 2026-12-11 核查。D 表示原表、Prefab 及 Holder 的配置，N 表示已检查的客户端普通路径，I 表示项目映射。输入指纹、具体组件和复核命令见[本批证据](../evidence/crusher-20261211/README.md)。

## 逐目标结算和赫德雷

- D：两人的常规攻击均采用阻挡优先选择器，按自身**有效阻挡容量**限制目标数，至少一名。阻挡对象优先于范围补选，补选使用普通仇恨（postFilter 4）。不同目标共享这轮攻击的命中样本，逐个结算。CRU-X 在受方普通治疗接收时乘 1.2；CRU-Y 在来源输出伤害时检查该目标是否被阻挡，不要求阻挡者是自己，乘 1.1。后者不限定物理或普攻，在防御／抗性计算后生效。无来源伤害不会派发持装者的输出程序。[两人的选择器与一级模组](../evidence/crusher-20261211/prefabs.json) · [Holder](../evidence/crusher-20261211/holder.json) · [既有目标选择](33-targeting-and-targetable-pipeline.md)
- D：赫德雷及锋而试在单目标攻击力计算事件中读取当下的 STUNNED／UNMOVABLE。S2 的眩晕、S3 的概率眩晕作为攻击附带效果在此之前尝试施加。N：AbilityStandard.OnCastOnTarget 在逐目标处理时虚派 CheckActiveBuffs；MeleeAttack 普通分支用 BattleRandomWrapper.Dice 判定。S3 的 25% 各敌独立，攻击命中样本仍为轮级。Y2/3 另以优先级 2000 先检查本目标存活、已被阻挡和缺少本来源标记，建立派生、无期限、来源独立的唯一标记；安装时施加一次标准眩晕（1.5/2.5 秒）。基础天赋随后取实际状态倍率。当次免疫眩晕，标记仍已安装；解除阻挡再阻挡亦不自动更新标记。父效果结束或标记被清除才有再次施加机会。[模板 5624、7268–7270](../evidence/crusher-20261211/holder.json) · [赫德雷](https://prts.wiki/w/赫德雷)
- D：S1 和 S3 的自疗用 ON_ABILITY_SPELL_ON 的 HealViaMaxHpRatio，分别由 BuffDuringSkill 和 BuffDuringCastingFixed 绑定。一轮释放只治疗一次，基数是当时自身最大 HP，普通治疗许可与倍率生效。S3 模式每秒另以 FixedValueDamage 向自己输出 100 点可致死流失，跳过普通伤判并禁 HIT 回技，既非按当前 HP 扣比例，也非治疗的负值。[技能与攻击组件](../evidence/crusher-20261211/prefabs.json) · [模板 5622、5623](../evidence/crusher-20261211/holder.json)
- D/I：S3 在 ON_OUTPUT_DAMAGE 或 ON_TAKE_DAMAGE 时检查对面的伤害身份为敌人且非无敌；符合条件的每个敌人按本次来源最多建立一个子项，后续触发不重置相位。子项创建满一秒起每秒固定 200 真实，技能结束清理。模板没有要求正式扣血，不可用击杀或成功扣血事件替代。周期使用 NoSourceDamage，BUFF／NONE／DAMAGE、attackHit=null、hitRecovery=true，source 与 killer 均为空；Y1、赫德雷天赋倍率均不放大它。自损则为单独的 LOSS、attackHit=null、hitRecovery=false。[模板 5621、5622](../evidence/crusher-20261211/holder.json) · [无来源与击杀归属](39-death-attribution-and-attribute-ranges.md)

## 乌尔比安的血线和队友击倒

- D/N：本性的坚守在普通 ON_TAKE_DAMAGE 同步自疗，然后外层伤害才提交。模板实际判断 **HP 比例严格大于门槛取 value1，否则取 value2**。恰好 50%（X3 为 60%）也取较大的恢复量。实例化的比较器读取伤前宿主 HP 和黑板门槛，无检查接收工作值是否已取消；已派发本事件的闪避／抵挡仍可治疗，LOSS 跳此事件。固定治疗遵守普通禁疗和受疗倍率。S2 模式只放大 value1、value2，血线阈值不变。例：X3、S2 专三、正好 60% 时本笔基础治疗为 175×2，受疗后 420；略高于 60% 时为 312，均受有效生命上限约束。[模板 5826](../evidence/crusher-20261211/holder.json) · [原生 HP 比较](../evidence/crusher-20261211/native.json) · [普通伤害与流失](11-damage-apply-and-hp-application.md) · [乌尔比安](https://prts.wiki/w/Ulpianus)
- D：血脉的哺养只在乌尔比安在场时工作，普通层按本人击倒累加，友方深海猎人获得自己的定额 HP/ATK 增量。受益者首次约 0.04 秒、其后每 1 秒按来源层数与自己有效层数的差补齐。Y2/3 将击倒来源扩到其他合格的深海猎人；自己由原模板计层，不应一次击杀叠两次。9 层给本人独立 +1 阻挡，潜5 将层数上限提到 10 并不延后第 9 层门槛。普通离场重置；装备 S3 且因自身特殊移动结束时写入 Card 关联数据，在新宿主重新建立层数与达标阻挡。[模板 5827、5828、7346](../evidence/crusher-20261211/holder.json) · [实际阵营、职业和队伍过滤](../evidence/crusher-20261211/prefabs.json)

## 两种船锚

- D/N：S1 的启动范围为前方三格加自身，启动选择与技能攻击选择均用 postFilter 10（按距施力者从远到近），保留自身阻挡优先入口。能力从输入目标周围半径 0.8 锁定最多两个地面目标，保留输入目标；原生 NetCatcherProjectile 首段 0 秒、次段上限 1.3 秒、身前偏移 0.5 格，到位结束。它没有先向首目标中心聚怪的阶段。弹道抵达时 LinkProjectile.OnHitTarget 在 splitDamage=false 路径先执行 Projectile.OnHitTarget，随后才启动连接协程；捕网两段各进入自己的 _DoPull。由此，无法牵引、即刻近停或提前丧失牵引均不能作为拒绝已经发生的物理命中条件。力度 1、重量与近停按[牵引契约](15-locomotion-native-semantics.md#2026-11-19-补核牵引公式与近停)，输出倍率取技能选定等级。[捕网字段](../evidence/crusher-20261211/prefabs.json) · [命中与牵引顺序](../evidence/crusher-20261211/native.json) · [技能备注](https://prts.wiki/w/Ulpianus#技能)
- D：S3 是向地块中心发射的独立直线弹道，速度 15 格/秒，HitBehaviour 只在抵达时检查地面目标。按发动时的阻挡和直线六格选目标格，命中半径 1.8，产生物理伤害与 6 秒标准眩晕。技能仍生效才执行去程。占原格的「从不混淆的方向」有独立 TOKEN 身份（装置受选类别）；原地化解障碍也执行自身特殊移动，但不另占格。返回模式不装第一天赋，返程动作收尾撤标志、放宽特殊地格限制、失败走击倒。HP 只接续比例，SP 清零，技能进度及第二天赋层数按专属字段接续。去程、原地回退及失败原生路径沿用 [Case 24](24-deployment-cost-and-supply.md#特殊移动的结束原因)。[技能及标志物](../evidence/crusher-20261211/prefabs.json) · [恢复、清 SP、平台保护模板](../evidence/crusher-20261211/holder.json) · [从不混淆的方向](https://prts.wiki/w/从不混淆的方向)
- I：跨实例技能活动期使用[贝洛内已列的公共缺口](64-fighter-threshold-and-bellone.md#项目接口边界)：新宿主正常入场，只恢复一次已付费技能的剩余时间与可停止状态。其它状态用 Card 的业务数据和新 Effect 实例分别还原。捕网、治疗、阻挡容量、输出倍率、拥有者专属标记与召唤物占格分别有既有公开操作。
