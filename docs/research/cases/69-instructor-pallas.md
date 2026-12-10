# 帕拉斯的祝福转移与逐笔回复

国服 PC 静态配置，2026-12-11。以下比较同一名帕拉斯各技能和模组的实际受益者。当前客户端标识、三种攻击模式、两套天赋的选择器及模板可在[证据批次](../evidence/instructor-20261211/README.md)复核。

## 一格内的两种作用

S3 模式接触光环使用 1-1（本格、部署朝向前一格），离开接触或卸下能力时撤回。友方验证器允许地面和空中、DEFAULT 类别，忽略通常禁选，保留友方禁选；职业掩码 639 为八个干员职业。非自身受益者还要通过根格 LOWLAND 检查。这里读所站地块高度，因此高台的近战职业不能接替祝福，特殊规则下站在低地的高台职业也可接替。接收者的部署类型和帕拉斯是否装 Y 都不能代替实际高度。高台上的帕拉斯本人可走自身分支。[实际绑定](../evidence/instructor-20261211/prefabs.json) · [地块](../../architecture/terrain.md)

来源自己保有优先级 0 的祝福候选。合格非自身接触送回同来源优先级 1 的 stop，暂时压制自己的祝福；前格高地的非自身接触在启动时结束。有效接收者得到 DEF、阻挡数及精力充沛检测。解除该接触即解除对应压制；前格空时自持、技能中途部署合格干员时转出、撤退时转回。非自身收受检查在进入时执行；原技能没有选定一个不可更换的护卫。多名来源按 Card、无 Card 按单位分区，甲的 stop 不应停用乙。普通攻击增益始终在施法者本人。精力充沛再按具体属性竞争，在低血线只有条件攻击力退出，DEF、阻挡不受影响。[Holder](../evidence/instructor-20261211/holder.json) · [同源竞争](01-buff-installation-and-parent-scope.md) · [PRTS 技能备注](https://prts.wiki/w/帕拉斯#技能)

二天赋在来源每一笔 ON_OUTPUT_DAMAGE 发起局部固定量治疗，范围仍为 1-1，使用友方 DEFAULT、双运动层、HEAL 用途、不限职业、无数量上限；没有检查 LOWLAND。高台前格可获得局部回血，合格的非干员也可进入名单。检查用目标的禁疗资格；来源受禁疗不妨碍为其它合格对象回复。已选目标的 FixedValueHeal 再以 ignoreHealFree=true 调用普通 Healing 的接收。该节点读取固定黑板值构造 NewHeal，不读取攻击力。治疗选择和接收须分别处理。[局部与全场选项](../evidence/instructor-20261211/holder.json) · [当前选择与接收分支](../evidence/instructor-20261211/native.json) · [Case 33](33-targeting-and-targetable-pipeline.md#42-同名-ignorehealfree-的选择与作用)

Y2/Y3 另有全场米诺斯标记和同一 ON_OUTPUT_DAMAGE 触发的具名能力，后者不限数量地查询标记并用独立的数额施疗。标记光环的 selfOption=INCLUDE，其他对象按实际组织标签和 HEAL 资格进入。局部回复和全场回复不去重：普通条件下，自己和前格米诺斯各可收到两笔，更远的合格米诺斯收到一笔。二天赋响应发生在目标的失手、闪避或抵挡之前。一次 S1 的两段各有实际输出则各触发一次；S3 同轮对三个目标各输出一次就触发三次。选中但在输出前已死亡的目标无法贡献次数。帕拉斯没有独立暴击倍率天赋，也不另用暴击、释放次数或实际 HP 损失计算回血。[装备能力](../evidence/instructor-20261211/prefabs.json) · [来源输出与目标伤判](28-damage-hooks-and-event-granularity.md)

## 连击选择与附件

S1 的 MultiMeleeAttack 使用 FROM_OWNER/BEFORE_SPELL_START，每段都重建施放名单，但自身 Selector 的 PPtr 为空，alwaysIncludeTarget 为真，段间不刷新 inputTarget。当前普通分支取不到 Selector 时直接跳过搜索，补回仍存活的原输入。首段击倒原目标，第二段没有新的范围选择器补另一人；也没有第二次发动或第二次来源命中抽样。对比焰尾 S2，技能时点相同，实际 Selector 绑定不同。S1 等一次 Attack 动画第 14 帧 OnAttack，然后由 MultiMeleeAttack 的 0.1 秒间隔驱动第二击。[技能组件](../evidence/instructor-20261211/prefabs.json) · [原生分支](../evidence/instructor-20261211/native.json) · [焰尾对照](27-attack-additions-and-damage-events.md)

S2 的眩晕是一笔标准主动附件，原表指定成功概率及 0.2 秒时长。技能攻击引用数据库 stun；有效描述 isDamageMissable=true。轮级 HIT_FAILED 跳过可失手附件。命中轮按概率与标准异常资格施加，后续目标的物理闪避不撤回先前的眩晕；也不生成第二笔 HP 伤害。S3 使用有实际 Selector 的 AT_BEGINING，启动锁定最多三名，输出时逐名检查原身份和生命。主伤均是同轮 NORMAL、MELEE、PHYSICAL。二天赋治疗没有 HP Damage.attackHit 字段。[技能及数据库](../evidence/instructor-20261211/tables.json) · [主动附件的轮级命中](38-damage-classification-and-permissions.md)
