# E6-B · 非主题池第23–44家族（2026-12-11）

范围 `act3autochess/V3_1_1`，22家族/22题定 ID（水遁忍者至泥岩巨像）。固定镜像 revision `9a71210244df6a1db918b9637a43418c4727a5fd`；客户端 manifest `26-11-27-15-08-30-14016618`。10 个 Enemy bundle、热更弹道 c4ef20 与热更 Holder cb7c54。配置静态证据，未运行实机或核实 XLua；未从外模式条件推成卫戍全场行为。

- [tables.json](tables.json)：原表图鉴/DB 全级、活动动态追加的21条 Effect（20 ID，暴鸰2条）、96 关卡文件（59 顶层、1 lookup、36 子关）对应 Ref、实际 SPAWN、地图地块和条件关联选区。暴鸰 22 Ref / 12关24 actions 合计名义55只；游击队盾卫 h07_07 与 _s 共3 actions、8只。破冰者仅 h07_07 的 /enemyDbRefs/8（无本关 SPAWN，也无活动追加）；全部上述 Ref level0 无局部覆写。无题定本切片 shared lookup，动态等级未确认。原表活动 round / count / coin 按实际 Effect；不将跨分支关卡合计当单局出生数。
- [config.json](config.json)：355 行为/受击体组件、0失败、11个实际引用弹道（含由祭司死亡 Holder 选择的2弹）、49个 Holder 依赖模板，保留完整 PathID、PPtr、对象和资源指纹、数值 byte enum；模板依赖中包括条件标记/外模式提供者引用，不等于实际安装。其余纯视觉对象未归档。
- 矿工游击队 enemy_3010_mcreep、集团军前线/核心指挥官 enemy_10125_uacomd / _2、喷泉水池 trap_279_pirene、警戒塔 trap_316_ubtower 与对应标记在本模式静态关卡和活动精确引用范围内均未命中；相关外模式分支仅具条件效力，不为缺口增加实际运行消费者。

## 区分机制的选中锚点

- **水遁忍者 10116**：根1827759897551444676，2 modes。Holder2046 启动切M1，2059 event39 失衡结束切回、2060 旋转到期，均有1s保护标记门禁。2045 先检当前mode及攻击/交战资格，再按 RotateAttack 实际 selector 装攻击瞬态2035：PHYSICAL/NORMAL/MELEE，DB 1s、半径1、倍率1.2、时长60s。BeginAnim -6436803710406485308 与 EndAnim -319308680425235772 的 BuffDuringCasting 实际 raw[11,18]（DISARMED + FORCE_DISARMED），为 #9 真实使用者；不是旋转全程缴械，2005 的视觉标记不扩大异常身份。
- **异质裂兽 10127_2 与破城者 10123**：Holder3095 每.3s、近身范围.9、候选必须带 enemy_mcreep_able_to_be_blocked，最多3名，3094 创建双边标记/范围轮次，关系移除减栈。不是普通 Blocker 候选容量多加3；此处特化标记供给不在卫戍，通用普通阻挡无须改写。破城者根 -9173101721158288707 的 _blockVolume=3；3070 将主技能 times 据指令标记设3/6（主 MultiRangedAttack -6312334248807957827 刷新次数、间隔.2、DB威力.7、初始CD5/10），实际普通常态3。异质裂兽 M0Shield 3654828297192105347 安装 Holder3082：event0 以 MAX_HP×.05 初始化额度；event10 若真实 modifier source 带 enemy_mcreep_self_mark，走 PHYSICAL 过滤 + BlockDamage dynamic，耗尽后切M1并触发 M1Start；否则 PHYSICAL_AND_MAGICAL DamageScale 1-.5。源过滤和类型过滤独立，普通物法减伤不消耗此盾，并非真正通用次数盾。该条件额度属于 #14 同族、现 barrier 没有最终类型参数（来源选择留Content）；本模式没有其条件源，不能当运行时已经消盾。初态同装 ASPD+100、taunt+1、FEARED/SLEEPING 免疫，普通标准工厂已存在。
- **雪孩子 10138**：Passive3793159282901691966→Holder2222 event38 ON_COLLIDE_WITH_HIGHLAND，查自身失衡和5s派生CD，施 PURE（固定5000）并装CD；event78/39 负责失衡模式进入/结束。沿[Case15](../../cases/15-locomotion-native-semantics.md)及其[高台接触方法选区](../forced-motion-20261118/collision/contact-ranges.json)，项目现 shifting.forcedMoved 包含 contacts 的格及法线，可筛选实际高台而非自行从速度/位置反推撞墙。既有接触通知、独立计时器、固定真伤及模式足够；不增碰撞域。
- **拥霜羽兽 10141_2**：Holder2210 event39 首次装2209 并尝试触发 switch；2211 event0切Speed，Passive -2447935739710815864 raw3 BLOCK_FREE、MOVE_SPEED FINAL_SCALER×2。按 Case109 双端取得/维护阻挡限制的 #9 统一身份；不以阻挡数0代替。幽灵组长与木驮兽下述无combat实例则不同。
- **木驮兽 10159**：DurbusAbility -3892053924575715313，实际筛同侧地面合法非 machine，排除已有 enemy_durbus_t[mark]，Validator7776839117263134735。DB max5、每份 MOVE_SPEED MULTIPLIER -.2；Holder4632 建 stack，4634 释放减栈，4633 根据满载/半载外观。_useHostRoute=true、_passengerUseBranchRoute=false、_killPassengersOnDetach=false、_finishPassengersWithNoReasonOnDetach=false，_delayToReleasePassengers=0。实际载运已有敌，不创建派生；沿 [Case112](../../cases/112-enemy-pools-visibility-freeze-and-cardinal-rays.md) 已核运输机制与 presence/route 各自真实 Ref、被运者停场/再入场。自身 mode 无combat，与幽灵组长 -4262607443439330038 同 Case110 原生拒阻挡条件，不能按二者图鉴看作 raw3。
- **祭司 10156 与投石机 10162**：4610/4611 event3非沉默时各发死亡弹，heal 1514088284839200328、heal_water 4721193280770713741（均寿命 .7s、不随源死亡失效、停止时查 hit）；普通治疗覆盖同侧地空，DB范围1.2/5倍治疗；水弹只在范围内选带 trap_pirene_init 的1目标，DB dynamic=3000。当前提取未闭合弹体内部最终治疗/水资源 action 注入，原表图鉴与实际死亡输出/选择闭合，按已有HP治疗/私有装置资源即可；无喷泉实际引用，保留未执行条件。投石机实际常态三连物理溅射（DB times3/范围.5/间隔.3），Special 另发 offset 弹、DB偏移3，并明确 FilterBuffToggleChecker9171084412283694210 要求 trap_pirene_func[enemy][real]；没有喷泉不宣称入戏。随机落点细节不扩大公共随机/几何接口。
- **警戒养家者 10196**：Talent1 Aura -7703846853129914234→6710 event6 只物法 1-.25，不等于对真伤/元素的全型庇护。普通模式的 AuraRealCheck 根据 ubtower_warning_mask[target] 选择，Holder6716/6717 按警戒目标计数切Warning、6713/6714 按追踪范围目标计数产生/解除实际 UNMOVABLE_PRIVATE（#9 条件来源）；SimpleTraceTargetAbility -6615013105788438394 动态找可达目标、速度+.5、普通优先警戒标记。原模式无警戒塔及警戒标记实际生产者，常态只有减伤Aura；route.setTraceTarget 已支持目标追踪。
- **破冰者 1069_2**：Passive -2689436054371631297→Holder142 event14 检实际 FROZEN 后 AtkScaleUp，DB明确3，不把冷一层判冻结。沿 Case100/112 的 #20 查询关联；仅题定配置/Ref，未见实际静态/动态出生。

其它题定机制：澪的双段普通/强化 MultiMeleeAttack（SP cost3，atk_scale1.5，不拆成弹药报告）；汽水瓶 3807 周期无源可致死 skip PURE、3806 持续更新 MOVE_SPEED 并依实际控制/阻挡复位（DB速度.3/max_time25/interval.5，Prefab .1 周期，覆盖桥未在本次另查）；面包机 Holder3805 未阻挡则触发周围自中心弹（DB2.5s/1格/2倍）；高能源石虫 Holder290 非沉默死亡弹（4倍物伤）；刀技厨师同侧地面 Aura+50 ASPD/+25RES；隐形术师 AdvancedCompoundToggleChecker 被阻挡关隐匿，解除3s恢复；寻仇者 HpRatioToggleChecker <=.5 时 ATK+100%；暴鸰 EnemySkill8530485036149232392 maxTriggerTime=1，发弹后 Holder335 切无攻击 mode、MOVE_SPEED FINAL_SCALER×2；狂暴宿主 Holder282 每1s无源skip PURE500；盾卫 taunt+1；泥岩巨像仅普通攻击与不改变战术结果的死亡日志502。按已存在的 Effect、Action/SP、独立弹道、普通属性、伤害与目标选择建模。

## 复查

从仓库根目录（必须匹配实际客户端及固定镜像；额外原生分支可查既有 Case15/Case110 的独立证据）：

```sh
batch=docs/research/evidence/enemy-e6-b-20261211
python "$batch/extract.py" --out /tmp/e6b-config-replay
python .agents/skills/arkbattle-native-research/scripts/archive.py --batch "$batch"
```

未改实现或测试。无新独立 Core 缺口；本批新增实证 #9（两正常使用者与一条件使用者）、#14 条件容量盾及 #20 题定未见出生查询样本；其余皆既有构件组合或明示 U，不重复编号。
