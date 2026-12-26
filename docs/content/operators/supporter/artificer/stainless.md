# 白铁（Stainless）

## 支持范围

- `char_4072_ironmn`，普通战斗各合法养成、潜能、三项技能 1–10 级、两项天赋及 CRA-X/Y 各三级。[参数](../../../../../packages/battle/src/content/operators/supporter/artificer/stainless/parameters.ts) 读取所选技能的 `overrideTokenKey`，按同槽同等级解析装置技能。[构造入口](../../../../../packages/battle/src/content/operators/supporter/artificer/stainless/unit.ts) 的 `createLoadout` 按技能将 `skill.device` 传给 `createFirepower`、`createSupply` 或 `createPrototype`。装置从部署卡读取主人，区分编队主卡和预置单位。
- [工匠供给验收](../../../../../packages/battle/test/content/operators/supporter/artificer/artificer.test.js) · [个人验收](../../../../../packages/battle/test/content/operators/supporter/artificer/stainless.test.js) · [Case 99](../../../../research/cases/99-stainless-devices-and-host-attack.md) · [原表、Prefab、模板和原生路径](../../../../research/evidence/b6-artificer-20261211/README.md)。

## 关键机制与依据

- **战地工程师**只发一张有限 DEFAULT 卡。精零／一／二的初始数和持有上限分别为 2／2／3，在场上限 1／2／2。精一发放 3 件时受容量 2 限制。每次部署消耗一件并起冷却，占普通空格、需朝向、零人口、零阻挡。补货不刷新冷却，不放宽在场限制。主人离场清装置，重入按[工匠约定](README.md)复用原牌。
- **节约经费**在精二解锁。主人周围九格内的自有装置手撤、损毁或技能销毁时逐件判定，成功补一件。普通概率 70%，潜五增加 10 个百分点。CRA-X（`uniequip_002_ironmn`）额外发放一件，容量和初持均为 4，仍至多在场 2 件。二／三级概率提升至 80%／90%，附近有装置时主人每秒自回额外 +0.1／+0.2，多台只取一次。CRA-Y（`uniequip_003_ironmn`）二／三级让各台装置覆盖的干员另得 +4／+6 攻速，独立叠加。见[模组与装置](../../../../research/evidence/b6-artificer-20261211/prefabs.json)。
- **本体**近战物理挡二。普通／S1／S2／S3 在 45 帧动画的第 13／13／14／14 帧释放，随攻速缩放。手动自回，开关技能均切换攻击模式，打断旧轮并清空目标模式的攻击间隔，无技能开场等待。依据[动画](../../../../research/evidence/b6-artificer-20261211/animations.json)、[模式切换与发放模板](../../../../research/evidence/b6-artificer-20261211/holder.json)和 [Case 07](../../../../research/cases/07-action-timing-and-animation.md)。
- **极致火力**（`token_10027_ironmn_pile1`）开启补一件，专三本人单体倍率 2。每台给前方友方 DEFAULT 干员 +12% ATK，技能内改为 +48%，不放大 Y 的攻速。技能中部署也直接获得强化，结束销毁自己的所有在场件。
- **高效补给**（`token_10027_ironmn_pile2`）专三本人攻防 +60%，按当前阻挡容量先取实际阻挡目标，再以近战范围补足，结束补一件。装置每 3.5 秒给前方干员 1 点普通外部技力，专三技能内每 2 秒一次。接触和换模式后等足首周期，满槽或阻回不补发。装置即使无人受益也每秒流失生命上限的 0.4%，强化时 0.8%。前两种白铁™多功能平台均为友方 DEVICE、全部位、无敌禁疗。
- **铁钳号·原型机**（`token_10027_ironmn_pile3`）开启补一件，专三本人攻击 +55%、攻速 +55。原型机限近战位，敌方 DEFAULT、嘲讽 −2、同阵营禁选、禁疗禁挡。背后干员受到的物理伤害每台乘 0.8。正常受击先由 HIT 回复 1 技力，再在接收阶段以 UNHURTABLE 取消；维修独立检查该笔来源，任意工匠均按原型机当前生命上限直接治疗 1%。前置命中失败不能回技，已进入接收的工匠攻击仍能维修。生命流失跳过两者。依据 [Case 38](../../../../research/cases/38-damage-classification-and-permissions.md) 和[维修路径](../../../../research/evidence/b6-artificer-20261211/native.json)。
- **独立炮击**不要求主人开技。5 点技力且有合法目标才施放，自损生命上限 2.5%。同侧地空选敌时只豁免同阵营禁选，排自身、无敌、隐匿和不可选。第 2 帧发射、第 10 帧结束，追踪速度 10。先结算落点半径 1.1 内除主目标外的旁伤，再结算锁定主目标。专三依次取每笔结算时白铁 ATK 的 1.5 倍和 3 倍，各算受者防御。两笔均由原型机造成远程普通物理伤害，保留目标闪避，不沿用供能攻击的命中结果。见[炮击实现](../../../../../packages/battle/src/content/operators/supporter/artificer/stainless/summons/prototype/artillery.ts)、[借攻与来源](../../../../research/cases/61-dreadnought-block-and-sword.md)。

## 取舍与未核实项

- 卡的重入冷却、接触光环逐 Tick 复查和模式清间隔遵循项目约定。装置按当前范围判断回收；不复刻客户端同帧轮询次序。原型机安装眩晕、冻结、寒冷、浮空、束缚、沉默与沉睡免疫；无受推和元素能力。异常编号对照[归档枚举](../../../../research/evidence/b4-chain-medic-20261211/native.json)。
- 在途炮弹从发射时的原型机快照查装置卡及主人，按[弹道契约](../../../../architecture/projectile.md#7-命中与内容状态)独立结算。白铁离场后借攻回查主人卡的初始化属性，原型机已注销时输出来源为空，击杀归属保留原引用。未实机复核极端重入和热更新。
