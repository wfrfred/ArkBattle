# 收割者的心烛、血镰与萃血

适用于本次国服 Windows 客户端静态普通分支。技能、敌人、两件装备、前后动画以及选定程序在[复查批次](../evidence/reaper-20261211/README.md)。[Case 38](38-damage-classification-and-permissions.md) 已证实心烛实际召唤链和不可修改数值位，本例补充取值、时点和具体消费者。

## 心烛与原敌人是两次结算

S3 在进入 mode 2 时选最多三名当前 HP 最高的合格地面敌人，受选类别 DEFAULT，排除 TOKEN、TRAP。只在开启时确定原敌人。每个原敌人召唤一枚中立 EnemyLikeNeutral，永久持有普通禁选、不可阻挡、不可移动及私有不可移动标志，无攻击，不能进蓝门。生成格在技能范围内优先近该敌，再近干员，坐标在格中心两个轴各 ±0.35 内随机。关联单位是原敌人；入场一次复制其当时普通 HP×0.60 作为满生命、当时有效 DEF／RES×1.0。敌人随后移动、减防或损血不会动态同步面板。原敌人结束即清理关联心烛；技能结束／干员离场按无范围标记选择器清场。心烛先被击倒不会直接杀死原敌。[原表](../evidence/reaper-20261211/tables.json) · [绑定](../evidence/reaper-20261211/prefabs.json) · [召唤与宿主监听](../evidence/reaper-20261211/holder.json)

- S3 平砍每次释放重选普通受击者，加上有效攻击范围内有心烛标记的中立地面目标，后一路忽略禁选。用标记判断资格，选择器未按召唤者身份过滤。原敌人走自己的普通物理结算，可同时吃到直接攻击和转伤。心烛的来源许可检查隐德来希标记，对不合格来源取消 HP／EP；项目依既有接收限制与伤判相位实施。此检查不会把一切来自本人的伤害都变成普通攻击。
- 心烛在目标前置（event 5）对来自有效源且非 BUFF 的未取消笔执行 `max(当前工作值, 当时来源ATK×0.35)`。例：ATK 1000 的普通攻击经防御算为 50，在心烛上提高为 350。萃血的 BUFF 法伤不吃此下限。其存活期间亦可被本人攻击所加的法术 DOT 命中；只排除心烛的偷血检查与 DOT 安装资格不同。
- 心烛目标 Receiving（event 10）在监听器执行时拒绝已取消的工作值，读取当时 Modifier.value。为正才以黑板传给原敌人。无需等待伤害 Applied，不按实扣／剩余血量截断。例如剩余 20 HP 的心烛收到 350，可在死亡清理前传 350。传伤是在其接收中同步产生的独立无源 TRUE／NORMAL／NONE（attackHit=null，hitRecovery=false）。新 Buff 由心烛作为程序来源建在原敌人上，故按 Case 39 的死亡归属规则，击杀 Ref 对应心烛，不冒记为干员；未重设 originalSource。[取值与最低量程序](../evidence/reaper-20261211/native.json) · [死亡归属](39-death-attribution-and-attribute-ranges.md)
- 无来源公式完成后、原敌人的第一个接收处理前已经固定计算结果，并禁止 MISS、BLOCKED 两类原生格挡（项目同一 BLOCKED）。原敌人仍可因无敌或接受资格失败而不扣血，特殊生命按其自己的提交规则扣减。该笔不会触发干员输出回血、偷取和 DOT。数值固定与允许取消是两套独立权限，`damageWithoutModify=false` 并不撤销固定。

## 天赋和分支使用不同的伤害阶段

特性绑 event 11，逐笔 HP 输出先排除 BUFF，再计短窗与逐笔自疗；窗口上限为实时阻挡容量，不约束攻击敌人数。取消目标接收不会撤销已计算的回复。第一天赋施加 DOT 走来源 event 8，要求 HP 伤害、目标活着、非 BUFF；挂载先于目标失手或抵挡判定，失手的主击仍可能留下 DOT。EXTEND 只重置生命周期，保留周期相位及首次快照。每秒有来源 MAGICAL／BUFF，attackHit=null，保留普通受击回技力资格。不使用无来源 poison 模板。目标存有 DOT 时派生给来源的比例自然回复只取一个有效实例。

生命偷取在来源事件 61（项目 `hp.decrease.settling`）检查非 BUFF、活目标、非 TRAP、非当前 PropLikeEnemy 特殊生命状态、无心烛标记，才触发具名能力。进入偷取节点前已取消的主击无偷取。接收成功且实际零减血不能单凭零减血排除。每目标叠到本目标上限，自身再受同一总上限；目标侧跨来源同属性取强，保留候补。改变有效 MaxHP 根据既有政策等比例改变当前 HP。[事件顺序](27-attack-additions-and-damage-events.md) · [标准偷取组](59-viviana.md) · [按击次数提交的实际敌人](11-damage-apply-and-hp-application.md)

S2 的血镰各自寄宿在本体与选中的一名场上低地友方，排除自身、装置职业，按最后部署排序。对象启动锁定，移动随宿主，不因后续部署替换。每 0.5s 分别以宿主为中心对九格地面合格敌人造成来源为干员的 PHYSICAL／NORMAL／ALL，attackHit=null；宿主当时是飞行阻挡模式时另查空中集合。两镰交叠处同一敌人可承受两笔，符合特性、DOT、成功后偷取。其施伤取实时 ATK 而非宿主 ATK，两处血镰都没有战斗 Unit、卡牌或独立攻击轮。[实际攻击与光环组件](../evidence/reaper-20261211/prefabs.json) · [周期节点](../evidence/reaper-20261211/holder.json)

REA-Y 三个等级实际以 0.5 秒周期检查 `CheckHasEnemyInRange`，使用当前攻击范围（含 S3 的 2-5），GE 2 则授予 +12 ASPD，失格移除。格范围分支读取敌方阵营 Enemy 实例、生命、有效身份和根格，忽略普通受选限制与空地，不计中立心烛；项目沿用 Presence 的逻辑在场采样。不同于血镰的逐脉冲普通目标查询。[同节点的格计数证据与项目政策](33-targeting-and-targetable-pipeline.md) · [本例范围读取](../evidence/reaper-20261211/native.json)
