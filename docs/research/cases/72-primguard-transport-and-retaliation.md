# Case 72 · 放逐舱、伤害来源与衰减庇护

2026-12-11，国服 Windows 客户端静态普通路径。两人的原始子职业为 `primguard`。原表、角色／技能／弹道实际绑定、碰撞体、模板动作和原生节选见[本批证据](../evidence/b3-primal-guard-20261211/README.md)。

## 克莱门莎的放逐舱

开启 S2 后，随形态安装的程序沿部署方向发射放逐舱。原地强制缴械最多 10 秒，放逐舱停止即提前撤销。水平／竖直舱分别配置速度 2 格/秒、飞行上限 1.5 秒和 1.1×1.1 捕获区。前方不可通行、高台、不可跨越的地块边或禁行坑边可使它在 3 格前停下，检查参数为 0.4 格与 0.02 容差。

- 乘员须可选、存活、地面行走，捕获名单和重量有各自的限额。每次捕获前比较当前人数 <15、累计重量 ≤8−本次重量，随后将人数和实际重量记入本次舱。免传送标记 `immune_shu_blink`、`immune_yu_blink`、`immune_clemnt_blink` 任一存在，或已消失、私有自缚、放逐组合免疫、巨型领袖、被传送 flag 免疫，均排除此候选。
- 装上 `ISOLATE` 组合（无法行动、无敌、不可阻挡）后身体仍在场。每次跟随先检查消失与到舱格的实际可达性，不可达便提前解除。本体落后时才用弹道坐标写目标位置。#100989 先调 #100990，再读 `get_mapPosition`、调 `SetPosition`。原生没有给乘员施加推力或设立牵引。停止撤掉派生乘员效果并在实际停止位置生成敌方地空均可受影响的半径 1.5 漩涡。三个对象均为弹道，无专属 Unit/Card。[模板](../evidence/b3-primal-guard-20261211/holder.json) · [碰撞体](../evidence/b3-primal-guard-20261211/colliders.json)
- `FORCE_DISARMED` 和普通 `DISARMED` 有独立异常身份。后者在无敌时失效，其普通免疫和 Anti 均不得误移除前者。实际镜像还包含放置陷阱、流形和异葬送葬人的强制缴械。放逐组合有独立免疫，不与沉睡互相识别。舱的捕获门槛还要分别查询自缚 UNMOVABLE_PRIVATE 和被传送免疫 TELEPORTED；普通束缚与拒绝失衡分别属于其他身份。前者在35种镜像动作模板出现，后者在8种出现，含黍的传送标记与 vampir；作用范围只以各自实际节点为准。已有[组合免疫研究](19-effect-selection-and-immunity.md)和[当前普通缴械](../../../src/core/effects/abnormal/disarm.ts)给出边界。
- S2 主目标由一般阻挡优先择敌给出，主目标周围半径 1.1 的地面副目标与主目标合计最多五人。两侧 S2 形态均为 MeleeAttackWithSplashDmg，主倍率读 `aoe_atk_scale`，副倍率键 `splash_atk_scale` 未配置，组件缺省 1。当前普通路径在有攻击黑板时以 MergeScale 将副系数乘实际主倍率，故专三分别为 2.5 和 2.5，伤害分类分别为 NORMAL 和 SPLASH，同轮共用物理命中样本。PRTS 备注写副目标恒为 100%，此处依实际绑定和 #93351 的黑板分支；未做实机伤害测量。[同一组件的已证公式](66-earthshaker-splash-and-highland.md) · [社区资料](https://prts.wiki/w/克莱门莎)

## 塔露拉的反击与庇护

S2 的常驻 guard manager 在受击时先排除 BUFF、环境、己方普通来源及没有普通来源但弹道发射者为己方的伤害；正当伤害可未取消，或已取消为 MISS、HIT_FAILED。已有防御窗口时不重入。触发节点 `useInputTarget=true, inputTargetType=MODIFIER_SOURCE, fallbackToProjectileSource=true`；#102085 取输入目标，空时再取回退目标后 `UseAutoSkillToTarget`。若给定目标不合格，#93445 才用实际阻挡／范围后备选择器再选中心，即使无中心也可发动。输入与波及选择器允许地空并按配置忽略隐匿，后备范围 1-1、地面。范围攻击以中心为圆心、半径 **0.9**；输入验证组件另配半径 1，二者不可互换。[技能组件](../evidence/b3-primal-guard-20261211/prefabs.json) · [取消筛选](38-damage-classification-and-permissions.md) · [PRTS](https://prts.wiki/w/塔露拉)

成功发动立即将本次仍可改值的物理或法术伤害乘 0.1，并给自己一份独立标准庇护。前 0.2 秒为 90%，从此刻至 1.3 秒线性下降至零。该次专属乘数和跨来源庇护分别结算。#97478 按原 Buff UID 找到已有实例，读取已生效时间、求当前值、调用 `TryUpdatePriorityBlackboardValue`；只有到期才 RemoveBuff。新建的庇护没有进入当前已固定的 Hook 名单，但能立刻压下同组较弱候补。伤害取消或 FIXED 工作值保持原协议；仍可触发的原因并不带来解取消权限。反击对每个成功的目标读自身反击所产生的 Modifier.value ×5% 普通自疗，受过量伤害、护盾/闪避等影响时不能改读实际 HP 差。[原生节选](../evidence/b3-primal-guard-20261211/native.json)

这两项各有可区分的跨来源结果。

1. 两发来源字段及击杀归属均空的弹道可分别来自友方和敌方，只有后者有反击资格且其发射者可成为中心。HP Request 当前没有弹道发射者身份，接收 Hook 也没有这次弹道上下文。即使遍历活跃 Projectile，同一位置的多弹也不能唯一对应本笔请求。建议 HP Damage 的请求保留独立、可空的精确发射者 Ref，通过弹道请求构造处传入；不改变公式来源、命中样本或击杀归属。[HP Request](../../../src/core/battle/resource/hp/damage/contract.ts) · [接收 Hook](../../../src/core/battle/resource/hp/damage/hook.ts) · [Projectile](../../../src/core/projectile/projectile.ts)
2. 标准庇护目前以定义闭包写死 ratio，以只读 `definition.group.priority` 排名，实例 `setState` 和 `reconcile` 不会改此数。反复删装会改 Ref、同强度的先后顺序及既有接收 Hook 身份。建议提供原位对标准庇护调强、同步更新 DEFAULT 组实例优先级与候补的公开操作。例：先装衰减庇护，后装常量庇护，当二者于某 Tick 同强时应保留原先登记顺序；强度随后穿越才换赢家。[标准庇护](../../../src/core/effects/protection/mitigation.ts) · [组选胜](../../../src/core/effect/operations.ts)

## 从实际伤害派生元素损伤

克莱门莎 S1/S3 的普通物理命中和塔露拉 T1 的法术命中复用同一种数值来源。#100496 的普通路径先拒绝已取消、非正 Modifier.value 或不合伤害掩码，然后以 `Modifier.value × ep_damage_ratio` 通过元素损伤公式创建新请求。克莱门莎 S3 还限定具体能力名 Attack，舰船炮击的物理段不重复加侵蚀。塔露拉 T1 没有限制为普攻，足迹、有效反击、簇火的法术段也可接续。元素类型与伤害掩码使用实际实例覆盖；不使用模板默认 DARK。附加 EP 自行走目标 EP 抗性、接收与恢复冷却。[原生节选](../evidence/b3-primal-guard-20261211/native.json) · [模板及实例](../evidence/b3-primal-guard-20261211/holder.json) · [元素机制](25-elemental-burst-recovery-timing.md)
