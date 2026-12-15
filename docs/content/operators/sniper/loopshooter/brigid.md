# 水灯心

## 支持范围

- 接入标准干员部署、普攻、S1/S2、天赋及 LPS-X（`uniequip_002_brigid`）全部三个阶段。回环特性及一级模组倍率由回环射手分支提供；技能特有的弹跳、停留及切割由个体实现。
- 验收：[回环射手分支](../../../../../packages/battle/test/content/operators/sniper/loopshooter/loopshooter.test.js)、[水灯心](../../../../../packages/battle/test/content/operators/sniper/loopshooter/brigid.test.js)。

## 关键机制与依据

- **分支·回收门禁**：启动普通或替代攻击前必须无在途回旋弹，登记和注销以部署实例及真实 Projectile Ref 区分；不是延长 Action 占用或冷却。普通出程速度15、返程倍率.25、寿命10s；出程一次原目标伤害，返程不再命中。动作结束、控制及技能切换不清已发射弹。来源离场不直接删除出程弹，返程无有效来源则停止；旧部署弹不得写入新部署门禁。依据 BoomberangTrait/BoomberangAttackTrigger、SimpleProjectile/AdvancedMovement，[Case16](../../../../research/cases/16-projectile-motion-and-hit-boundaries.md)、[Case17](../../../../research/cases/17-projectile-stop-and-termination.md)。
- **行动配置**：普攻与S1 30F单次段、12F释放，S2 30F单次段、10F释放；攻速缩放限.1～1，无额外起手。普通仇恨选敌，DEFAULT 敌方地／空，不额外空中优先；普通锁定后按可接收 HP 资格，不重新普通索敌。依据对应 RangedAttack 组件、AdvancedSelector、实际 mapper 和 front/back 骨骼时序。
- **T1**：第一次达到输出次数阈值时终止计数，获得永久物理闪避及相应阶段模组攻击增益；按源输出事件逐次计数、非攻击轮或实扣血次数，即使目标拒收、失手也可能累计。依据原表 `trigger_damage_count`／`prob`／`atk`、Holder 5948 event11、5947。
- **LPS-X**：一级起 `talent[10].atk_scale` 在每次计算时，以来源当前位置的 x-4（3×3）碰撞重叠检查目标，不从发射点或弹的位置计算，非径向距离。依据 `narant_e_001` Holder 7246、CheckTargetInRange。
- **S1**：攻回 AUTO 替代型，普通攻击与强化攻击共用 Action 时钟及门禁；`times` 是含首击的总尝试预算。首段速度15、弹跳6、返程恢复原速再乘.25，寿命25s。每次到达动态查询当前落点1.7范围内最近合法敌人，优先未访问；无未访问可选不同于当前目标的历史目标，只有一个目标不会重复同一目标。各跳是真实飞行，共享释放轮 attackHit，不在跳跃时重新抽样。依据 BounceProjectile／BounceHitBehaviour／NearestRangeSelector 及 [原生证据批次](../../../../research/evidence/loopshooter-return-20261209/README.md)。
- **S2**：攻回 MANUAL，持续时间由等级配置，无开场延迟、无目标也可开启；技能状态选择独立普通攻击形态并重置攻击机会，不解除实际在途门禁。首击先安装切割与停顿效果再主击，主击 miss 不免附；弹跟随有效目标停留1s，失效提前返程。切割由目标挂载独立效果而非弹道持续碰撞，首段等待，按0.25s累计相位推进（8/15/23/30Tick），有效期1s、逐次复验合法目标。伤害 NORMAL/RANGED、attackHit=null；不随弹道或技能结束清除。依据 Holder 5949 event2、BrigidS2ParacurveMovement、`attack@cut_duration`、`attack@interval`、`attack@projectile_delay_time`。

## 取舍与未核实项

- 非正常终结不等于原生已证回收。按项目已确认策略，消除或超时等任何终结均注销对应真实 Ref，防止已消失弹永久锁攻。普通未消除出程终止尝试原目标保底一次，消除不补击，返程无伤害；S1/S2 极端终止不模拟未闭合的强制回返或补打分支。
- 使用项目通用运动命中半径、累计寿命、固定 Tick 时序，普通到达后下一 Tick 转入返程移动；原生亚 Tick .01s等待、极远返程 EnsureLifeTime 调整及暂停期间弹道速度修正的精确相位未闭合，按实际寿命终结安全解锁。S1 等距采用已有距离／仇恨稳定排序，不复制原生未知的次级平局键。
- 来源仍有效时采样实时攻击力，否则用发射样本并保留原 killer Ref（live source 为 null）；切割保留相同来源、独立攻击上下文，不读取当前技能激活。T1 使用现有 `damage.sourceOutput` Hook，而非另造原生接收前事件；这是项目已确认的输出计数阶段。
