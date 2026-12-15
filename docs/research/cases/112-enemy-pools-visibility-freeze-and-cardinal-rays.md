# 主题敌池 B · 隐匿与阵营禁选、冻结生产、四向射线（E4）

2026-12-11。`act3autochess V3_1_1` 40家族/63 ID；固定镜像 `9a71210244df6a1db918b9637a43418c4727a5fd`；按当期 manifest 实际 prefab、Holder、弹道和活动/关卡输入。证据：[A 隐匿与折射](../evidence/enemy-e4-a-20261211/README.md)、[B 石像与寻路、乐团](../evidence/enemy-e4-b-20261211/README.md)、[C 访问团及魂灵](../evidence/enemy-e4-c-20261211/README.md)。静态 DBRef 与共享 lookup 不当作同一种出生；动态池/词条的实际等级、运行时注入与热更未实测。

## 1. 隐匿附带同阵营禁选与条件 immunity（#9 关联）

业余竞演者 `enemy_10031_cnvsld`、节日爵士乐手 `enemy_10034_cnvsax` 真实共用 `enemy_act38side_invisible` Holder1779：实际 ALLY_TARGET_FREE raw15，INVISIBLE 免疫时相应派生 ALLY_TARGET_FREE immunity。隐匿、迷彩与同阵营禁选的读侧不是同一名字，派生免疫应由真实起止效果参与，不推出全员的隐匿免疫都自动免 ally 禁选。现 `packages/battle/src/core/effects/visibility.ts` 的 allyUntargetable 及 Effect enable restriction 足够组合。例：隐匿来源被抵抗，伴随禁选不能继续阻止同阵营选择；未开启这种伴随机制的普通隐匿不附该行为。归已有 #9 的真实生产关联，非新独立 Core。

守墓石像 `enemy_1172_dugago` 两型 Stone Passive（基础 -4961426696699949555）raw `[3,22,8]`，BLOCK_FREE、UNMOVABLE_PRIVATE、UNBALANCE_IMMUNE，LEVITATE immunity 独立；RebornTalent 选择石像 mode，经过自身定时后切飞行 mode，实际保留折射。石像无 combat，并非一概飞行。按 Case11/109 的复生生命提交、双端关系及标准 #9 子身份；不能把过渡禁挡用硬写阻挡数0或改阵营代替。现有移动限制、层次和寻路组合已足够，不增新号。

## 2. 标准寒冷/冻结的生产与读取边（#20 关联）

冰爆源石虫两型 `enemy_1067_snslime` 家族的实际死亡弹（见 A 所选真实 ID）安装 e2c_cold→e2c_freeze，与已存在的冷配对/冷拒绝逻辑一致；雪怪小队 `1064` 的倍率查实际 FROZEN，非冷任意层。冰原卫法者/御法者 `enemy_1191_krgrg` 家族死亡弹 Holder998、979/980 可按目标 Character/Token/Trap 与其他类别走 e2c/c2e；喷射罐/喷爆罐 `enemy_1385_winbom` 两型实际 e2c 冻结没有 c2e 额外减抗。均是已有 #20 的生产/读取关联，不冒充灵知的按组成精确清洗直接消费者。例：第一次冷和已形成冻结选择不同，e2c 冻结结束不能抹除独立其他减抗。现 for-ally policy 已表达主体状态。

## 3. 受失衡伤害、SP“弹药”和真实四向几何的排除例

冰原卫法者/御法者实际 Holder999、282 失衡判断启动固定周期无源纯伤（damageWithoutModify、setOriginalSource=false）。即使社区描述按失衡距离，当前选中路径不是 DamageByDistance 与 rupture；因此不加入 #22/#23，序列化默认周期及 DB 覆盖桥未完全闭合。狂暴凶豕兽移动冲撞按已定 Navigation isMoving 策略与 Case15，非碰撞新领域。

寻路者等实际所谓弹药计数是 SP。以 `enemy_1213_mtrsnp` 寻路者狙击手为例，max/init1、increment0，Holder742 event26 查 SP 决定 mode，头部射击 Holder741强制 ModifySp -1，现 SP/Action/Mode组合足够，非 #17 AmmoCounter。

聚焦/棱镜魂灵残迹 `enemy_1429_lrwzrd` 两型定向方法 #93621 证明比较 abs(dx/dy)，选择单一四向，等值横向；实际四向弹宽0.65，轴向矩形交查询足够，非任意角线段 #24 的新消费者。真实 shared lookup 对两型激光初值/增幅覆盖及 1409_2 CrossBomb 的 interval/倍率见 C。魂灵法骸的转向弹体、数量与间隔用现 `Projectile.onTick/update/remove` 及私有状态即可；独立弹道次数/宿主生命周期不必进入 Core 几何定义。

## 4. 同场实际运输与外模式条件

`m10` 真实 trap_196_cnnon 配置 level1、skillIndex0，DurbusAbility 1713350954125455844 选同侧地面重量≤3、拒已有 `cnnon_projectile_arrive`，释放时按 `_passengerUseBranchRoute=1`，给 `cnnon_t[release]` 及到达标记。寻险水手 `10043` Holder3698 每0.3s 查并消费 release，EXTEND 1s、MOVE_SPEED FINAL_SCALER×2；具体运行时乘客选择依合法位置与队列。属明确退入场的运输/路线重分配，用 presence、route、精确 Effect 组合，非 #12 不解绑 Change。架桥所需 tile_sandrope 本模式未见；旧图清算/冰淇淋机/特化音频条件亦无实际关卡/活动命中，保存绑定但不假定触发。折射十个实际ID可沉默+70RES、方阵每源+200DEF，独立 Aura/Effect/attribute 贡献足够，不扩大标准 Effect 数值域。

本批确认 #9 的直接状态身份与 #20 生产/读取关联，没有独立新增 Core 缺口。未知动态注入与静态默认/社区版本冲突逐 ID 保留条件，不据此创设新接口。
