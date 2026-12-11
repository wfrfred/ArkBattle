# Case 107 · 引星棘刺：移动炼金场、围绕范围及专属追加单元

2026-12-11 · [证据批次](../evidence/b7-alchemist-20261211/README.md) · [PRTS 引星棘刺](https://prts.wiki/w/引星棘刺)。适用于普通战斗、原表全部精英阶段/潜能/三技能十级及 ALC-X/Y 三阶段。静态配置和客户端 fallback，不是实机或 XLua 路径验证。没有专属可部署 token 卡；药剂为实际逻辑弹道，而非 Unit、地形改写或可攻击装置。

## 基础与天赋

- 高台普攻，物理远程普通单攻对地空；E0/E1 range 2-1，E2 3-5，S3 常驻 3-9。15/45 帧普攻，S3 模式普攻21/45帧；实际 RangedAttack timeMode=0、waitForAttackEvent=1、maxAnimScale=1，弹速10，寿命10s。
- T1 本人 ATK 直接乘算 +3/6/10%，潜五 +4pp；攻击范围内其他干员存在则技能单元持续时间 +1/2/3s（潜五+1s）。实际 Default/S3 模式 Aura 排本人、mask639、地空；thorn2_t_1[ally] 计数，然后 Holder5036 在技能准备事件16写 Token/Mark 的 projectile_delay_time。沿现有存在性与释放采样政策处理，仅影响新单元，不对已发单元续时，也不延长 S2 的移动/扩张时钟。X2 延时4s（潜5s）、X3 同并攻力+15%（潜19%）。
- T2 精二始：所有合格友方/敌方单位 ASPD ±5。在开战时以行列分别收集连续至少6个可步行低地格，静态并集（非部署格资格，非持续随改地重算）；处于这些格的单位额外同幅一次。来源在场才提供；地空候选、目标受选限制按实际两组 GlobalAura 与 CharacterSharedTileAura 配置，视觉扫描顺序不复刻。X 不改变该天赋。Y2/3 幅度 ±8/±10，直线门槛6/5。
- Y2/3 每次部署事件12先 retire 所属旧 special anchor，再从正前方最远有效范围格投放 projectile_chr_thorn2_e003_s{1,2,3}，飞行约0.5s；落点3×3的额外 T2 区域与道路的额外候选同 buffKey，取一份不四倍。三种为 type=1、寿命非定时、managedBySource=true；它本身不治疗或伤害，S3 特有围绕点。#73555 AddRangeTiles 纳入当前有效 anchor，#73538/39、#73547 保留链接的 polygon；本人离场且链接集合为空才停，重部署 retire 的老 anchor 同理等待旧区域消失，不能被新部署重新收编。额外 ASPD 区域以当前锚和存活部署者为资格，不因旧区域保留而令 T2 永久在线。
- X 全阶与既有 [Case17](17-projectile-stop-and-termination.md)：同阵营非 graphic 的任意 type=1 弹道存在即SP自然速+0.1/s；S3 围绕执行体 type=0，不因围绕仍有效延长 X 的资格，短命的 S3 实际投掷粒子 type=1 才计入。Y1–3 按 Holder7362 event107 筛 SKILL，将该弹黑板 cached_atk 乘1.15再写回；不是本体属性常驻，也不是额外攻击倍率。CacheAtkToBBBehaviour #73128 存储当时原始 ATK，另存 atk_scale，#73131 随周期增加 scale 至 cap。故后续 Y 仍随公式倍率乘1.15×原 ATK；上限是 scale 而不是未经 Y 修正的固定伤害值。

## S1

自动自然回复，ReplacementSkill 替代原攻击机会（不是独立手动施法），选择范围内最低HP比例、同值最新部署的我方普通可选非装置职业单位（mask767，包含本人、召唤物；不要求已受伤）。绑定角色根格，释放/目标失效沿实际 ROOT_TILE 和 Case33 输入记忆策略。Skill 动画45F、18F释放；_recoverSpIfTargetDead=1 及原有替代攻击失败返还政策。弹速10，抵达后按 projectile_delay_time 留存 5–8s+T1 延长。以落点九宫格 BoxRange 选择地空友方普通目标；每个接触者安装独立无限且随单元清理的 DEF 加算 +45→100、自然 HP/s=快照ATK×0.08→0.20，两者跨单元加算。不是按秒定时 Healing、不检查普通可治疗性，不产生 HEAL Event；离开清除，重入新建。并不造成投掷直接物伤。

## S2

自然自回手动 CastSkill；按范围内地面敌方普通优先级选1，若无，正前方最远合法格（实际 TileSelector filterType29，不须可部署/可通行）；Token/Mark 两分支同45F、17F，timeMode=0、maxAnimScale=1。技能结束即可回SP，不等场结束；1–6级一份，7级起两份充能。按目标根格发射弹速10，弧线挂点/±1Tick不复刻；发射在途即 type1。

抵达后寿命10/12/15秒+T1；初始半径1.1，距自身发射时根格中心归一化径向以0.1格/s外移，自身格投掷不移动，半径以1.1×0.13=0.143/s增长，基础持续10/12/15s后停止移动和扩张，延时段继续保留最终区域。Prefab Thorn2S2AdvancedMovement 与 ScalableAuraHitBehaviour 同时读取独立 remaining_time；#90172/#90174方向与时钟、#89378/#89382乘法后逐Tick扩展，非全程动态追踪施法者。接触地面双方：
- 友方：固定自然回复每秒=快照ATK×0.09→0.18，无 HEAL Event；
- 敌方：每场独立两个自然回复 FINAL_SCALER（固定 HP/s 与 MaxHP 比例 HP/s 各×0.5），普通治疗 target beforeReceive（实际 Holder216 event6 及 IsHeal）×0.5；多个场按乘算（2场25%），不成为跨技能共享取强。再建立独立 DOT：首次0.9s，之后每1s，威力=快照ATK×当前技能 atk_scale=1→1.8；伤害 BUFF/NONE、无实时 source、保留施法者击杀 originalSource、正常目标法抗/接收、不复用原轮 attackHit。Holder5033→[Case38](38-damage-classification-and-permissions.md) / [Case39](39-death-attribution-and-attribute-ranges.md)。离开/单元结束清所有接触子项，不保留 DOT 或减疗；重入重启该接触者时钟。
- 多单元、源未留场、同阵营资格与清理沿锡人、旅骨既有配方；S1/2 的逻辑接触刷新可按项目每 Tick 进行，无须复刻 tickInterval=10 资格检查节流。

## S3

自然手动 CastSkill，常驻扩范围和模式1（thorn2_s_3_born event24 + CheckSkillIndex），45F、21F释放，无独立持续锁技。选范围内阻挡数最低、同值最新部署的至多3/4个友方干员（mask639，包含本人，不含装置/召唤物；阻挡数为当前有效容量而非已挡人数），无其他目标时可投自己格。实际 selectors AdvancedSelectorWithTagAndBuffKey 同源 thorn2_s_3[buff] 排除项亦保留。释放时出生短期真实 projectile_chr_thorn2_s3 type=1，飞行寿命0.5s，零直接伤害；同释放 PolygonProjectileToTile event4 的 #98287 读取 castTargets 的 tile，创建 type=0 projectile_chr_thorn2_s3_polygon 并 AddRangeTiles，一次激活独立一组固定 tile 锚及攻击快照，而非每瓶单独伤害。Y 当前有效 special anchor 追加到本组点，重复 tile 合并，与本组关联生命周期；不会后续追踪已选择干员移动或合并不同批次。

区域构造经 2026-12-12 [定向补核](../evidence/convex-region-laser-20261212/README.md)：固定格中心作凸包，删除内部/共线中间点。当前普通客户端 #76371 对每条凸包边依次保留两个向外法线偏移 .325 的端点，连接相邻偏移边端形成 **bevel 切角凸区域**；旧记录据社区资料推断的延长支撑边求交（miter）并不符合此实际分支。两个不同端点生成全宽 .65、纵向止于端点的平端矩形；单点结果保持点，无额外半径或方盒证据，单点粗选外接盒更新被跳过，实际 coarse query 范围仍未实机闭合。项目可按明确的数学点/线/凸区闭集判定，勿声称复现 Unity 物理容差。#76368 先粗选，再按真实 Unit.hitColliders 分流 CircleCollider2D / BoxCollider2D，读实际 offset 和半径/盒尺寸；被区域内合格友方（排装置）实际阻挡的敌方亦加入范围；地空敌人可受持续法伤，同一脉冲并集去重。区域不因源退场终结，寿命18–23s+T1，重叠独立批次均独立周期输出。

每区域独立整体时钟（一秒），AttachToTarget 延0.5s、PolygonSelectorHitBehaviour.OnProjectileReached 建立判定区域，首脉冲不等完整周期；攻击倍率和3属性降幅按区域抵达后年龄每秒增长而不是敌人在场累计，因此后入敌人使用成熟场数值；CacheAtkToBBBehaviour 及 ProjectileBBIncreaseByTimeBehaviour actual _onlyIncreaseReached=1。每脉冲安装持续 interval=1s 的 thorn2_s3_enemy_buff，先派生三个 FINAL_SCALER 降低（M3 ATK -15→-30%，DEF/RES -35→-50%，每秒 -1pp），再作无来源 Magical BUFF/NONE 伤害（M3快照ATK×min(3.9,2.1+0.12×n)，n≤15）。同名降属性通过 thorn2_s3_enemy_hit DEFAULT 竞争、按 |atk| priorityBBKeys 取强，三项来自同一赢家；伤害仍分别独立触发。逻辑根 _detachBuffsWhenTargetLeave=1/_detachAllBuffsWhenStopped=1 清理所属精确子项；不将1秒脉冲减益做永久持续状态，具体调度按实际脉冲查询与既定 Tick 方法，不额外增加重入立即伤害。无 source 和 originalSource 区别沿既有公式来源/真实来源政策，无新 damage 分类。

## 项目实现边界与验收

- S1/2 的共享炼金场可以把 alchemy-unit.ts 原固定 CIRCLE+GROUND 的内部策略改为构造期选择 contact 几何/层、落地推进和终止时钟，使用既有 projectiles.update、Effect scoped contacts、自然回复贡献、接收 hook。无需扩 Core 弹道状态机。Y snapshot 是行业分支消费者的显式发射采样，而非全局属性 hook。
- S3 几何是公共原语新增候选 (#24)：现 Shape 只允许 CIRCLE、BOX、轴向 CAPSULE，overlaps 仅 rounded-box Minkowski，inRange 直接接受该 Range。不能精确表达斜线/凸多边形；例如 (0,0)→(4,4) 半宽0.325 与半径0.2敌人，中心(2,2)命中，(0,4)不命中；单 AABB 两者都收，水平/垂直 capsule 不能无误覆盖斜线。待补的几何事实为凸区域与实际命中几何的静态交查询（包含点、任意方向平端矩形、凸多边形）。[本次补核](../evidence/convex-region-laser-20261212/README.md) 证明原生窄选同时支持圆和矩形，卫戍假想敌：管两形的真实根 BOX 属 Unit.hitColliders（Case109）；仅圆支持不足以覆盖题定未来共战。Geometry 和 Targeting 的具体接口待架构讨论，不要求新增 sweep/地块碰撞或修改 Unit/Projectile 生命周期。点选、特殊瓶加入及阻挡并集、周期与胜者、已释放 scope 均留本体。现有公共坐标/向量可在 Content 表达同算法，但无业务的数学原语属 Geometry，不需新 Core domain。
- T2 开战地图读取 passability/LOWLAND（不能按 buildPlacement）；已有地图查询和卡/单位持有/留场钩子可保存静态集合。源消失/重部署与额外 anchor 链接通过实例 Ref 精确生命周期处理，不增卡 UID 假身份。S3 降幅用已有 attribute contribution 组及单赢家方案。不新增标准削弱共组（无异名来源意义）。
- 代表验收：S1 满HP仍投、本地格含空/地、叠两场 DEF/HP/s、Y1只影响单元快照；S2 目标移动后根格锁定/无敌落点、两场×0.25回复及各自DOT首周期、源离场、T1额外时间只冻结终局半径/位置；T2 连续6地格被不可步行格截断、可步行不可部署格计入，地形变化不重扫、道路与Y重叠不三倍；S3 点/斜线/凸包内外、友方实际阻挡例外去重、迟入成熟场、两场各独立伤害而降幅取强、同脉冲先减抗后计算伤害、Y额外点跨源退场连结及重部署旧点清理。
