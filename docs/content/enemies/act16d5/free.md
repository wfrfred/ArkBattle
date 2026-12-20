# “自在”

[本体](../../../../packages/battle/src/content/enemies/act16d5/free/unit.ts)和[参数](../../../../packages/battle/src/content/enemies/act16d5/free/parameters.ts)支持[敌人表 9a712102](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/enemydata/enemy_database.json#L323056)的 `enemy_1517_xi` 等级 0、1。[act16d5_ex08](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act16d5/level_act16d5_ex08.json#L3402) 波／片／项 1/0/0 用等级 1，无覆写。[出兵回放](../README.md#普通关卡与集成战略)保留原图晦明地块。根 7463747593712868037，地面步行，体积 1，命中圆半径 0.1。免疫晕眩、沉默、沉睡、冻结、浮空。

## 晦明与复生

[天赋 8025049196348021445](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L22000)按 [dynamic=1](../../../research/evidence/enemy-e2-b-20261211/configuration.json#L2511) 以阳入场。与地形共用互斥的 `buff_yin`、`buff_yang`。[Holder 20/21、30–32](../../../research/evidence/enemy-e2-b-20261211/holder.json#L678) 在来源公式按双方当前身份，同色威力 ×0.6，异色 ×1.4，缺任一身份不变。

[RebornTalent 4093891106878954181](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L17189) 首次致死保留同一单位和晦明，5 秒等待后半段插值至满血。返回时翻转自身当前身份、攻击力 +5%、无敌 10 秒，按新模式重设技能初冷。形态独立于颜色。没有证据表明场上有实际生产 `dusk_c[flag]` 的同侧单位，未接离场清除联动。

## 普攻与纬地经天

客户端 26-11-27，`enm_art_16.404456.ab` 的 `enemy_1517_xi.skel`（TextAsset 7164430992422144691），映射速度 1，30 fps。[Attack_01](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L22796) 与 [Attack_02](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L6371) 第 15/30 帧对阻挡者或射程内地面仇恨目标发射法术追踪弹（速度 10，寿命 10 秒）。第二形态同一释放向同一目标发两枚，`_lastTargetDuoAttack=1`。

- [图鉴](../../../research/evidence/enemy-e2-b-20261211/configuration.json#L219)、[首形 -5078226124385314107](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L6389)、[复生 5825968719031212741](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L19450)。初冷 15 秒，结束后冷却 30 秒。[首形标记](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L7543)和[二形标记](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L5916)各自初冷 0、优先级 1。各形态首次有可选普通地面敌对目标时瞬发一次，结束时重置完整普攻周期。标记不锁定后续十字的目标。启动锁全场最近普通地面目标，复生后增加最远，按[上限 2](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L14586)取不同单位。单人只发一枚。同距取稳定顺序，双弹按远后近处理，同距裁决及双弹先后未实测。
- Skill_01 / Skill_01_02 均在第 15/40 帧发射 `projectile_enemy_xi_s`。取释放时位置，失效回退输入位置。[立即到达 -7855866468130938784](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L177) 无延迟，按首个投射物 Tick 处理。[到达 -4548406760647221152](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L563) 对十字内地空普通目标造成一次远程溅射法伤，忽略迷彩。[停止 -4519650946385698720](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L631) 由 [TileSelector -4836567430269165472](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L473) 选格，未限数量。技能动作 FLIP_BOOL，按先伤害后逐格 flip 处理。每弹独立，两弹重叠可翻两次。同 Tick 内回调精确次序、非格心目标及不可部署格筛选未实测。
- **作用格证据**。在 [projectiles.c4ef20.ab](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L3) 的 CAB-34af01ecb5d2ad63aca01b6e0d71279d，按到达组件的 `_rangeToLoad` 追到 [PhysicsRange 2236365473075372128](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L1056)。补查同 GameObject -8839744435590061984 上的 BoxCollider2D（class 61），-4286062064984711072 的 m_Size 为 5×1，-1320571431930355616 为 1×5，均零偏移，Transform 8159984468466409568 与父级 -1882475511200997280 均为单位缩放。翻格取落点所在格及上下左右各两格，中心一次，共九格，地图边缘裁剪。普通地面不生成晦明。

[定向测试](../../../../packages/battle/test/content/enemies/act16d5/free.test.js) 使用[原关同类晦明地块](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act16d5/level_act16d5_ex08.json#L526)的控制器。零帧入场且无普攻占用时，第 450 Tick 起手，465 发射，466 命中并翻格。等级 1 对阳目标先扣 360，再翻成阴。七个空地面位置由后入场者验证。复生场景另在致死前切为阴，返回时翻为阳，重叠处先扣 315 再扣 735，格子回到阳。

## 破桎而出

按[原表两层](../../../research/evidence/enemy-e2-b-20261211/configuration.json#L2314)分别读取 ShieldBurst 和 ShieldBurstReborn，复生前／后初冷为 30／40 秒（等级 1 为 50／60），每层 2500／3000（等级 1 为 3500／4000）。半径 3 内有地面目标才起手。与十字同时就绪按同级随机。结束重置普攻周期，技能冷却 70 秒。

[BuffDuringCasting -5875746412120335675、-7994729210065085755](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L5164) 在施法期间免疫失衡，依次装三份独立屏障。[Holder 24/23](../../../research/evidence/enemy-e2-b-20261211/holder.json#L2365) 与[鼠王](../act5d0/rat-king.md)同样允许单笔余量穿层，此处按最终物理、法术扣减，末层耗尽中断本次施法。真实与元素伤害直达生命。

MeleeAttack -3817395697489306939、-143962695392191803 释放时重查范围，近战溅射法伤 ×6／×8。按三段动画总占用 15 秒（等级 1 为 10 秒），Skill_02_End 第 11/20 帧输出，即结束前 9 帧。End 是否完整计入 duration 未实测。选择器静态字段有单目标上限，图鉴明示范围伤害，按范围内全体普通地面目标结算，实际覆盖机制待核。
