# “炎佑”

[参数](../../../../packages/battle/src/content/enemies/act1autochess/yan-guardian/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act1autochess/yan-guardian/unit.ts)支持卫戍协议 [`enemy_9012_acloon` 等级 0](../../../research/evidence/enemy-e1-a-20261211/configuration.json#L2948)。47 个关卡引用均无覆写。[控制器](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L17719)是 ALLY 侧飞行 Enemy，具有路线、重量 10 和标准受力，无阻挡和受阻能力。[同阵营禁选](../../../research/cases/109-stronghold-enemy-mechanism-contracts.md#L15)按标准效果处理。

## 召唤与盟约

外部通过目录取得 Definition，传入飞行模式、朝向和路线，接续 `unit.initialize` 和 `unit.add`。实际召唤只借 [dragon 分支路线](../../../research/cases/31-route-operations-and-state.md#L121)，[不登记调度等待](../../../research/cases/30-scheduler-action-data-fields.md#L204)。本片验证构造与入场，人数门槛、版本、召唤次数与间隔留给玩法侧。

- 无外部输入时按 [acloon_enable](../../../research/evidence/enemy-e1-a-20261211/holder.json#L153) 进入形态 1，攻击 600、生命上限 12000。
- [`yanBond({ mode, members, attackScale, damageTakenScale })`](../../../../packages/battle/src/content/enemies/act1autochess/yan-guardian/bond.ts) 返回初始化用的 Hooks。`members` 由玩法侧给出所属玩家本场炎盟约成员的 Unit Ref 列表，每个实例一项。入场时只采样一次，取仍存活且在场者的有效攻击力与生命上限，各自求和的 30% 作最终加值。比例按[黑板](../../../research/evidence/enemy-e1-a-20261211/configuration.json#L3136)覆盖[模板](../../../research/evidence/enemy-e1-a-20261211/holder.json#L187)的 0.5。按[图鉴](../../../research/evidence/enemy-e1-a-20261211/configuration.json#L299)保留底值，特殊在场身份的纳入规则未核实。
- [普通与强化召唤](../../../research/evidence/stronghold-yan-summon-20261122/content.json#L144)均可指定形态 2，项目采用外部配置优先。普通倍率均传 1。下半场强化按活动描述分别传 1.5 和 0.1，攻击按最终倍率计算，承伤倍率只作用于可改量的 HP 伤害。旧版与正式版的覆盖顺序和第二只延迟不在本体推断。

普通清洗撤销[友方禁选](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L22947)、[灼燃附伤](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L10487)、[元素损伤免疫](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L11617)、[聚合加值](../../../research/evidence/enemy-e1-a-20261211/holder.json#L243)和独立的[强化盟约倍率](../../../research/evidence/stronghold-yan-summon-20261122/content.json#L211)。聚合效果停用后重新启用沿用入场样本。清洗不回退形态，追逐与[元素脆弱光环](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L10545)仍由各自能力维持。

## 追逐、普攻与元素

[追逐](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L12711)通过[共享程序](../../../../packages/battle/src/content/enemies/mechanics/pursuit.ts)接入备选路线。每 0.25 秒按仇恨搜索地空普通目标，横纵偏移各 ±0.4，到达或搜空保留仍有效的目标。空场每 5 秒尝试随机低地。射程内有可攻击目标或正在执行行动时停步，攻击冷却期间也不追近。以移动限制近似射程到达，同格重启和退路地块完整资格未核实。

[普攻](../../../../packages/battle/src/content/enemies/act1autochess/yan-guardian/action.ts)按半径 2、间隔 2.5 秒、地空仇恨选敌。[形态 1](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L16643)取至多 3 名，[形态 2](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L28427)取 1 名。客户端 26-11-27 的 Attack 原长 45 帧，第 19 帧各发一颗[追踪弹](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L1277)，每秒 10 格、寿命 10 秒。共用本轮命中样本，每颗按命中时攻击力造成等额法伤，来源注销后回退到发射快照。

[元素天赋](../../../../packages/battle/src/content/enemies/act1autochess/yan-guardian/talent.ts)按[来源事件 11](../../../research/evidence/enemy-e1-a-20261211/holder.json#L98)对每笔 HP 伤害输出附加当前攻击力 20% 的灼燃损伤，技能每跳逐目标触发，无需等实扣。自身在[事件 5](../../../research/evidence/enemy-e1-a-20261211/holder.json#L293)取消各类元素损伤。半径 0.8 内地空敌人获得 [20% 元素脆弱](../../../research/cases/38-damage-classification-and-permissions.md#L347)，只放大元素 HP 伤害，离圈或光环结束后移除。

## 祛恶之焰

[两种形态各用一项技能](../../../research/cases/08-action-eligibility-and-interruption.md#L147)，初冷和结束后冷却均为 15 秒，启动优先于普攻，行动互斥，沉默阻止启动。两者都锁定一个地面目标。`postFilter=15` 排序和半径绑定未闭合，项目暂按仇恨排序，形态 1 沿用普攻半径 2，形态 2 用技能黑板半径 1。

- [Skill](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L12542) 对[主目标](../../../research/evidence/enemy-e1-a-20261211/holder.json#L308)生效。[Skill_2](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L19918) 每跳按[主目标当前中心半径 0.8](../../../research/evidence/enemy-e1-a-20261211/holder.json#L385)重选地空敌人，含合格主目标，无人数上限。均为每秒 60% 当前攻击力的 NORMAL 法伤，作用方式 NONE。
- [线弹](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L210)不等 Attack 事件，立即以每秒 10 格追踪。直击倍率为零，项目省略直击和对应附伤。命中后挂载[周期效果](../../../../packages/battle/src/content/enemies/act1autochess/yan-guardian/flame.ts)，等 1 秒再首跳。采用命中起算 7 秒，按当前阶段顺序完整连接含末跳。`hit_duration=20` 未见绑定到弹体寿命或效果期限。
- 同一主目标上，[单体](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L12627)与[溅射](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L20003)各有一个跨来源 UNIQUE 组。同型后到的线不叠伤、不刷新，异型可并存。
- 主目标离场或消失、行动中断时清线，同 Tick 再出现也不续接。停弹撤销消失监听和该弹挂载的周期效果，自然停弹后留 28 Tick 后摇。起算点、末跳、中断清弹、零倍率附伤和后摇边界均为项目取舍。

## 表现与验收

`unit.ts` 导出的 `mode(self)` 返回 1 或 2。`attack.started` 的 `actionId` 为 `normal-attack`、`Skill` 或 `Skill_2`。弹道 ID 为 `projectile_enemy_acloon` 和 `projectile_enemy_acloon_line`，使用 `projectile.launched`、`projectile.impact`、`PROJECTILE_ENDED`。行动收尾见 `ACTION_FINISHED`、`ACTION_CANCELLED`。Skill_Begin、Skill_Loop、Skill_End 原长分别为 20、30、25 帧，技能 animKey 为空，未依这些动画推算出伤。

[定向回归](../../../../packages/battle/test/content/enemies/act1autochess/yan-guardian.test.js)覆盖追逐与停走、三目标普攻和元素脆弱、盟约快照与清洗、两种喷焰的跨来源竞争、主目标死亡当跳的溅射、同 Tick 断线和到期后恢复普攻。
