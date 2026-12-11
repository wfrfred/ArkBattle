# 96 · 凝滞师的回跳、停顿开始与法伤传导

安洁莉娜、铃兰和溯光星源共有普通攻击先装标准停顿、再对同一受者结算法伤的路径。后续技能分别使用范围光环、普通追踪弹、一次锁名单的连锁弹、钩索和跨受者的固定法伤。2026-12-11，国服固定原表、实际 PC 安装资源及常规原生静态分支。以下未运行客户端战斗或核实 XLua 热更覆盖。角色等级、技能十级与所有模组精确值见[原表](../evidence/b6-decel-binder-20261211/tables.json)。[证据索引](../evidence/b6-decel-binder-20261211/README.md)

## 一张可以回访的名单

溯光星源 S1 发射时锁普通目标。速度 15 的弹抵达后，ChainLightningHitBehaviour 才令 ChainedSelector 从抵达点查 1.7 格并一次填完整链。近者优先，等距按仇恨及 UID。含首人最多三名额，继续时从上一名位置查找。先用尚未入列的合格目标，用尽才可从已入列者选回，排除刚刚一名。两人在彼此范围内可 A→B→A，只有 A 则到 A 为止。0x180a6bf3f 所属 #76723 的 fallback 和 #76730 的首人／减一构成与异客普通链共享的 #13。改动为同一选择器的一种配置，敌人不会在第一跳伤害之后再加入本次候选。[选择及命中方法](../evidence/b6-decel-binder-20261211/native.json) · [异客](93-passenger-storm-and-chain.md)

据具体弹体与命中历史分支推断，第三项可以实际伤到 A。S1 弹 keepAlreadyHitTime=0，普通追踪弹多为 −1。#73424 先查身份历史，`UpdateAlreadyHit` 负时长存 −1，零时长存当前战斗时刻，`CheckTargetAlreadyHit` 只在负值或记录严格大于当前战斗时刻时拒绝。故同帧 A 的零时长记录已到期。三段均使用本轮攻击命中，无跳数衰减，各自处理普通停顿与本地伤判。没有 stop 时额外伤害。将零当作永久去重会丢第三段伤害和停顿尝试。[碰撞体](../evidence/b6-decel-binder-20261211/radii.json) · [实际弹体](../evidence/b6-decel-binder-20261211/prefabs.json)

## 牵引的两级目标

溯光 S2 的武器动作在精七范围内先按剩余路线最远选敌，普通 selector 为后备；专三可同时选两名。每支主弹保留自己对应的选中对象和命中位置。EmitProjectileUseAbilitySelector 使用 LinkOther 的局部半径 1.0，排除该主弹目标，近者优先补足 2（专三 3）人。两支主弹的集合各自计算，允许重合。弹体存位置，后继 Harpoon 沿这个位置施以 0/1/1 级拉力，同一钩的连接阶段 1s。发出时刻与位移、每钩伤害分开；不因位移无效而取消法伤。[实际能力和两级弹体](../evidence/b6-decel-binder-20261211/prefabs.json) · [半径](../evidence/b6-decel-binder-20261211/radii.json)

`LinkOther` 是选敌的能力。#101527 在普通有父弹路径 0x1811b83b9 取 `Projectile.get_ability` 供子弹初始化；主技能的 activeBuffs 是 sluggish，LinkOther 自己的列表为空。子弹仅覆盖 ON_HIT_OBJECT 动作为有源 NORMAL/NONE 法伤，沿用父能力的停顿附着（3s）、发射命中样本及普通当前来源公式。主、钩命中都可触发天赋；每个接收者自己的减伤／闪避资格仍独立。不存在额外攻回出手。这个例子只需现有单弹、局部选择和原攻击上下文。[子弹发射](../evidence/b6-decel-binder-20261211/native.json) · [弹体取得能力附件及结算顺序](27-attack-additions-and-damage-events.md)

## 停顿开始与天赋受者

溯光的叠速监听挂在敌人身上，Holder 5213 event36。#102631 读取同宿主这次真正启动的主 Buff 的逻辑键，比对 `sluggish`，接着比较主 Buff 的来源与监听来源相等，再往来源加层。铃兰、其他来源的停顿均不贡献。本次攻击造成伤害、目标当下减速和后来覆盖选胜都不是计数条件。项目扩展 #15：同宿主的其他 Effect 实际开始后同步派发给现有合格监听，以受者、开始的标准身份和来源作筛选，各来源各算层。该事件不是 Effect 的 ON_ENABLE、周期或 HP 成功事件。安装免疫在 NewBuff 之前拒绝的输入没有开始；已开始、后来在异常抗性或覆盖竞争中失效的输入与之不同；按已有安装顺序，不能以返回安装成功或当下 enabled 代替开始通知。PRTS 的停顿免疫备注不能推出“只要当前速度没降就忽略开始”。铃兰天赋实际检查宿主当前持有生效停顿，按周期刷新脆弱，因此是另一种观察。[真实程序](../evidence/b6-decel-binder-20261211/holder.json) · [安装与开始顺序](01-buff-installation-and-parent-scope.md) · [PRTS 溯光星源](https://prts.wiki/index.php?oldid=451934)

溯光另一项天赋对每名受者单独计时。接触建立当前模式标记，独立的 `[check]` 每 0.1s 查同源普通或 S3 标记，无标记时自清，持续在界内才升至高档脆弱。两模式重叠则可持续。初次接触配置 advancedOptions=1、ignoreTargetFree=0，按同类 TargetValidator 核实的入口排除当时敌对 TargetFree。已入场的附着及后续不可选，与首次进入的检查不同。PRTS 将其合写成无视无法选择，项目保留上述阶段边界。[接触链](../evidence/effect-recharge-and-contact-20261206/contact-boundary/README.md) · [本案实际接触配置](../evidence/b6-decel-binder-20261211/prefabs.json)

## 链接传导的计算边界

溯光 S3 每 0.1s 在扩展范围中优先保留两名合格的同源链接并补空位，普通技能攻击只取带本人标记者。链接受者的 Holder 5210 event6 接受任意有效来源的未取消法伤，排除 `INSTANT_KILL_LIKE_DAMAGE`、`link_damage` 与宿主局部锁。它在接收前的事件6设置宿主局部锁，读取 `Modifier.originAtk`，乘 15–25%，通过本人 S3_Attack 选择器排除原宿主，给另一链接受者建有限一次的触发项（0.1s、首次不等待）；没有另一人就无后续。事件6尾部及事件7另清局部锁，不要求原笔实际扣血成功。5211 用 `FixedValueDamage(MAGICAL, NORMAL, NONE)` 独立结算，无源、无当次来源穿透，接收者的公式及其伤判仍适用。传导既不绑定攻击轮也不递归；该模板未禁止受击回复。当前原表实际设该斩杀标记的三个模板都是无源 PURE，普通防递归和类型／来源筛选已经足够，不为本案新增全局斩杀标签。来源可以是友方其他输出，不要把读取点接在溯光本人的攻击动作里。[两个传导程序](../evidence/b6-decel-binder-20261211/holder.json) · [标记写入者](../evidence/b6-decel-binder-20261211/tables.json)

#99412、#73022 读 modifier 的 +0x80。有源攻击入口 0x180b6d712 以同一 AttackInfo 引用调 #66419，来源及目标 Formula 改写后在 0x180b6d748 调 `GetFinalAtk`，将结果交给构造路径并在 0x1809523dc 保存。缓存和固定有源入口也留存。#66440 读取该威力，正倍率下是 `max(0, atk × scale + addition)`；其原生非正倍率分支另绕开 addition。项目当前 HP Calculate 已按本项目公式计算此中间量，但公共 `Calculated` 仅有 type 与 amount，后者同时已经过防抗、保底与来源输出倍率。#19 是在 HP Calculate 为后续接收阶段保留一个不可变的防抗前威力，无需再调用 Formula 或公开可改写的参数集合；该值在接收处理后仍保持不变。非正倍率边界沿用当前项目公式，本案不另作公式重构。[原生读写窗口](../evidence/b6-decel-binder-20261211/native.json) · [当前计算](../../../src/core/battle/resource/hp/damage/calculate.ts) · [当前契约](../../../src/core/battle/resource/hp/damage/contract.ts)

例如原始威力 500，逻各斯的受者公式加 150，则防抗前为 650。主目标 50 术抗、无其他修正时收到 325；专三传导给零抗者从 162.5 计算。有额外脆弱、护盾或过量伤害时，初始请求 500、输出或接收 325、HP 实扣都不能还原 650。给另一链接者 50 术抗时，其传导额再降为 81.25。项目验证应分别比较这两个目标。[公式与伤判权限](38-damage-classification-and-permissions.md)

## 模式范围

三人的普通范围、铃兰 S3 的每受者自然回血与天赋增强、安洁莉娜未开技时的停攻／回血及 S3 通用失重都可由已有机制表达。安洁莉娜 ISW-α 另用 roguelike 门控，模组额外全场重量 −1 可以与普通 `mass_loss` 同存，失衡或浮空者的周期伤害不携带攻击轮，三阶强制浮空沿用 #9。三人没有可部署专属召唤物。[模组组件与目标选项](../evidence/b6-decel-binder-20261211/prefabs.json) · [骨架与技能映射](../evidence/b6-decel-binder-20261211/animations.json)
