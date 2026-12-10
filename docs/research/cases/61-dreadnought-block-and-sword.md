# 无畏者的阻挡倍率、免死与耀阳

2026-12-11，固定中文原表、Windows PC 普通静态分支与 PRTS。资源绑定和方法选段见[本批证据](../evidence/dreadnought-block-and-sword-20261211/README.md)。以下对照可用来判别同一套干员、召唤物与模组的计算结果。

## 阻挡关系有两种查询

- **DRE-X** 在来源计算每一笔伤害时检查目标。斯卡蒂的 `skadi_e_tr`、临光与其剑的 `nearl2_e_dmg` 都检查目标本身，三个关系筛选开关均关，成功后对该笔攻击倍率乘 1.15。原生 `CheckBlocked.Execute #102972` 的普通门禁是目标的 `get_isInCombat`（虚槽 153）。Character 查正在阻挡的数量，Enemy 先查入向 blocker，再查出向阻挡数。因此甲挡住的敌人被乙攻击，以及敌方单位自己正挡着其他单位，两种情况均合格。无须猜测此次攻击者或双方距离。临光 X 的 `isToken=true` 部件实际选中耀阳自己的 PassiveBuffAbility。此倍率不能代替输出来源，不能与本体部件叠算两次。[部件、模板](../evidence/dreadnought-block-and-sword-20261211/bindings.json) · [阻挡方法](../evidence/dreadnought-block-and-sword-20261211/native.json)
- **临光 S3 的伤害类型**在释放的 `nearl2_s_3[damage]` 程序内另查。当前由自身或所属耀阳阻挡时，分支各产一笔 PURE，其他情况产一笔 PHYSICAL。第三方干员阻挡的普通敌人可吃 DRE-X 的物理倍率与天赋穿透；不会单因第三方阻挡就变成真实伤害。两项条件均随实际阻挡关系变化。原生保留来源普通 AdvancedApplyDamage 进入有源计算的分支见 [Case 38](38-damage-classification-and-permissions.md)。[S3 输出模板](../evidence/dreadnought-block-and-sword-20261211/bindings.json)

## 耀阳的落格与出生伤害

S3 先让本体获得攻防和模式，再触发别名 Sword。所选 `SpawnTokenOnTileByIDAbility` 唯一目标为 `token_10019_nearl2_sword`，不强制生成；TileSelector 使用 x-5，地面可部署过滤、额外摆放限制和已有角色占用共同筛选，最多一格。中心由本体占据。先在合格格上找可选地面敌人所处的格，以格内最高仇恨择优；敌人候选未填满名额时才走按自身朝向的前、后、左、右候补。不把命中圆与一个地块相交当作敌人中点在格内。没有合法格时，召唤失败，本体技能继续。在有敌格中同分的细序不从空格候补方向推定。本批未作同分的实机复现。[PC 选格分支](../evidence/dreadnought-block-and-sword-20261211/native.json) · [技能备注](https://prts.wiki/w/耀骑士临光#技能)

耀阳入场有独立的技能和接力标记。攻击中心随剑，在 x-5（本格加四邻格）对可选地面敌人造成真伤并晕眩；接力合格另产一笔真伤。每次采样的是剑出生前最近参与判定的干员牌，临光本人也可满足。倍率与晕眩读剑的 `sktok_nearl2_3`，Y3 提升本体天赋后剑仍是自身技能的 3 秒。剑的普通行动绑定 NeverTrigger，仍可阻挡、被击倒；技能结束和本体离场都会清理尚在场的剑。[接力与出生采样](24-deployment-cost-and-supply.md) · [召唤物](https://prts.wiki/w/耀阳)

**借攻与来源是两项事实。** 首笔 MeleeAttack 与 `SetAtkScaleAsHostBasedFixed` 共属剑技能；事件 4 时，非零攻击力的剑查本体 ATK，以“技能倍率 × 本体 ATK / 剑 ATK”设本轮倍率。主人查找先取在场对象，再尝试同 UID 的 Card 属性快照，两者均缺或剑 ATK 为零时 TryGet 返回失败，不作本次覆写。接力额外段在剑的 Buff 上单独执行 `baseOnHostAtk=true` 的有源伤害。剑仍为实际来源，X 的 TOKEN 专属部件可在其来源公式发挥作用。普通 S3 刚开始时本体已获技能攻加成；不需要为剑在本体离场后保留一套常驻场外状态。[借攻指令](../evidence/dreadnought-block-and-sword-20261211/native.json) · [剑技能与伤害来源](https://prts.wiki/w/耀阳#召唤物技能)

## DRE-Y 的优先级和临光再部署

两个 Y 模组都在归零前拒绝消耗既有有效不死，普通竞争成功才使用本部署的保护。当前缓存 Holder 里斯卡蒂 `skadi_e_muso` 为 −3000，临光 `nearl2_e_003_tr` 为 0。胜者在后继安装 MaxHP 最终倍率 0.4 与 ASPD 加值 30，再按新上限的 100% 复原；临光 Y2/3 此后在标记合格时触发一次本体 `rebornAttack`。额外伤害资格沿用她本次出生标记。操作期间保持原单位、格、卡与活动技能，撤退及脚本移除不消费保护。项目按既定 1 HP、致命实损先固定再恢复、有效不死优先政策处理。[生命提交政策](../../architecture/vitality.md) · [Holder 及实际部件](../evidence/dreadnought-block-and-sword-20261211/bindings.json)

临光 S2 把本部署选择好的普通或接力 withdraw Buff 留在自身。超时由技能 END 结束它，其 ON_FINISH 先向原 Card 写一轮冷却倍率 1.25 或 1.0，再强制撤回。提前手撤、普通 HP 击倒也会结束已装的 withdraw Buff：Character 的 OnFinish 先进入 Unit 与 Entity 的收尾，容器 Clear 调用各 Buff 的 OnFinish，派发事件 1，然后才以原 Card 回收。由此推导，上述正常退出也使用已选倍率，不应让提前撤回绕过罚时，或把提前击倒改判为技能退场。这里的证据是静态调用顺序，未运行实机。强制撤回和费用规则另见 [Case 24](24-deployment-cost-and-supply.md)。[选定方法与位置](../evidence/dreadnought-block-and-sword-20261211/native.json)
