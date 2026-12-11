# 主题敌池 C · 类型次数盾、复生及派生结算（E5）

2026-12-11。`act3autochess V3_1_1` 40家族/63题定 ID，另实际和条件派生；固定镜像 `9a71210244df6a1db918b9637a43418c4727a5fd`，对应当期 manifest/Prefab/Ability/Buff/Holder。[A 猎狗至囚犯](../evidence/enemy-e5-a-20261211/README.md)、[B 重犯至暴虐兵长](../evidence/enemy-e5-b-20261211/README.md)、[C 猎狗、血裔、集养者](../evidence/enemy-e5-c-20261211/README.md)。静态出生、活动随队/生成及共享 lookup 不混同；有关外地图机制的实际绑定存在，但若本模式缺条件生产者，结论限定条件。无运行时/热更执行验证。

## 1. 私有次数盾的类型准入（不扩 #14 标准额度盾）

莱茵生命防卫科高级成员 `enemy_1249_lysdb_2` 实际 Shield PassiveBuff 2241554086718559515，Holder6907 event10 先 PHYSICAL filter、后 MAGICAL filter，BlockDamage 成功才 count+1、max1结束，不接纳 TRUE/ELEMENTAL。实际 `lysdb[damage_block_once]` → Holder `enemy_lysdb[damage_block_fixed]`，disableOverride=1，是独立私有 key，并非标准 `damage_block_once` 公共竞争组。不同于 Case109/110/86 额度盾扣剩余容量，也不同 PropLike 次数生命实扣1。 [Case109](109-stronghold-enemy-mechanism-contracts.md) 中再生 9010 的 Holder4356 是自己的 DEFAULT key（非 disableOverride），当前复生时向其他敌人授五次物法盾。两者都需要 **当前最终 HP damage type，先筛选、成功才消费**，但相同底层 BlockDamage 节点不证明标准组或统一库存。

12-12 回查 [Case38 §15](38-damage-classification-and-permissions.md#15-标准伤判竞争组快扫2026-12-09) 与 [既定成品及私有计次边界](../../architecture/effect.md#标准伤判效果)，撤回原报告将其扩为 #14 标准次数盾的设计判断。现 HP decrease receiving、`context.calculated.type` 与 `decrease.cancel(..., BLOCKED)` 可合法组合，作用于具体 Effect 的 count、独立组及耗尽后继，不新增标准次数盾工厂或独立 Core 缺口。普通公共 `damageBlockOnce` 仅星源/年的实际同名 DEFAULT 无类型筛选，保持不变。

区分：真伤1→物伤10，应先实扣真伤并不耗盾，第二笔物伤抵挡且结束；不能套无类型筛选的公共一次盾。频次盾是否按类型消费取决于实际配置，E1 9020 `_filterDamageType=false` 则不同，不给所有次数盾默认物法限定。普通 BlockDamage 最终类型、取消、数值和容量边界已 [定向补核](../evidence/protection-type-admission-20261212/README.md)，不借静态零值差异改变已定项目接收政策。

## 2. 复生、离场原因及派生生命

锋盔两型 `enemy_1104_lfkght` / _3 的 RebornTalent maxRespawnCnt=1、HP20%、5s；仅实际一 mode 而指定 index1。定向 Unit.SwitchMode #79909 0x180b49958–6b 索引<0或>=长度直接返回，不为无效 mode 造 Unit。沿 Case11 项目同 Ref 1 HP 假死、计划复生；不是 #7 跨 Unit 已付费技能接续。最高 ATK 取未带同名弱化的真实候选，不按来源擅缩 `_buffKeyExcluded`。

血裔 1360/1361/1362/1363 实际死亡派生 action，#103057 排除 FALLDOWN。出口/坠亡/普通死亡、SCRIPT 等原因仍用既有死亡/离场 Hook 区分，不把一切结束均当普通死亡生成。血裔 1360 Holder1066 event21 吸血2.2×Modifier.value，定向 #101043 读 value 而非 realDelta；现 `sourceApplied.received` 足够。例：敌人剩余HP1而受到100的已接收伤害，不能按实损1计算该吸血；坠落后的结束也不能当普通触发。吸血的精确 cap/倍率与派生标记由实际Content 决定，不加 HP 源协议。

集养者 `enemy_1436_dsdivi` 两型实际 Holder4522 event7 HP比例<.5且未沉默/无split_mark，触发 skill0，casting raw22；Holder4521召同型1，先给无源防递归标记与带源 CopyHealth 缺血比例伤。沿 Case29、现 `targetApplied`、spawn/attribute/route，有足够原语；不是裸克隆全部生命/技能，也不能让后代无穷分裂。饲育者 `1437` 两型 Holder4519 开始时先 p1、否则 nested p2、否则3，4510–4512死亡才生成预选体；共享 lookup `0.prob1=0` 名义关闭1434赘生甲壳分支，实际模式覆盖桥保留限定，不把候选全部当实发。沙地兽及岩蛛等真实派生、子裔血裔链见 B/C 证据；已登记关系后增加阻挡容量的效果沿 Case22，非新 Core 阻挡策略。

## 3. 真正状态门禁与预攻击（#9 / #16 / #21 / #20）

集养者两型与派生血珀 `enemy_1367` 的 raw22 自缚是 #9 实际标准身份（复查 C 的完整ID）；孽罪/渎罪奇美拉 `1425` 两型 triggerAnim 装 raw[11,18] FORCE_DISARMED，仅条件生效，污染源入口本模式未证实，记条件生产关联。访问团盾卫等属性/耐性不误作类型盾；弧光锋卫实际失衡开启周期无源纯伤，Holder1372→282，非距离创伤 #23、有源解耦 #22。

囚犯 `1116` 两型、`1118_2`、`1119`，重犯 `1121` 两型的实际预攻击门禁查 PALSY（有效麻痹层，非 PALSYING 震颤）。例如 Holder384 先装4份计数，Holder385 ON_BEFORE_ATTACK 无 PALSY 才消；剩1切R、Holder415下一预攻击切L。#79121/79144 在0x180b0087e/0x180b04ffd 调 Enemy.OnBeforeAttack 后实际 Cast/EnemySkill.CastToTarget，#66693 消费 event26；故计数不是伤害命中/实损或 #21 最新释放接纳问题。现 `hasEffectiveEffect(...paralysisMechanism)` 与 Action.prepare 足够，归 #16 真实查询关联、#21 对照，不重复计算直接新缺口。例：准备阶段有效 PALSY 层但没有震颤也应阻止这一层消耗；未命中的普通攻击不能无条件恢复计数。

`1071_dftman` 实际 e2c_frozen_atkscale 检查 FROZEN，但原表没有 atk_scale，沿同版本 fallback=1 的已有静态路径；未证实动态补键不宣称有效增伤，为 #20 查询关联。其他普通技能、锁血/复生、独立冷却、伤害/属性和模式选择以实际字段及已定政策组合，不新增独立公共编号。

## 4. 链术冻结名单与真实逐跳的区分（#13 横向复核）

萨卡兹子裔链术师 `enemy_1225_dkmage` 两型的实际 `projectile_enemy_dkmage` 为 SimpleProjectile + ChainedSelector + ChainLightningHitBehaviour，`onlyCheckHitWhenReachTarget=1`、`selectTargetOnce=0`（[E5-B 实际绑定](../evidence/enemy-e5-b-20261211/README.md)）。沿已明确的 [#89035 选择与命中路径](../evidence/chain-targeting-20261208/README.md)，此开关为抵达时先一次锁定完整名单，再 `_HitTargets` 逐段结算；**非每段伤害后重新索敌的动态飞行**。普通去重、无免费或回访验证器，活动 lookup 实际覆盖链倍率（.85→.6）；每段 HP/EP 结算仍归内容。该敌是固定名单链的共享配方回归样本，不是新独立 Core 缺口或 #13 新策略消费者。
