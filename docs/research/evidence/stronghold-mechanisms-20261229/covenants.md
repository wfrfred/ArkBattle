# 规程盟约配置逐项核查

[案例 121](../../cases/121-stronghold-covenants.md) · [批次说明](README.md)

## 复查范围

国服 ArknightsGameData `9a71210244df6a1db918b9637a43418c4727a5fd`。在该版本原表仓库根目录执行下列查询。末两列分别为活动效果键和环境模板，缺失标记只涉及同名顶层键。

```sh
python3 - <<'PYTHON'
import json, subprocess
def read(path):
    ref = '9a71210244df6a1db918b9637a43418c4727a5fd:zh_CN/gamedata/'
    return json.loads(subprocess.check_output(['git', 'show', ref + path]))
a = read('excel/activity_table.json')
v = a['activity']['AUTOCHESS']['act3autochess']['V3_1_1']
t = read('battle/buff_template_data.json')
for mode, data in v['modeDataDict'].items():
    ids = set(data['activeBondIdList'])
    print(mode, len(ids), ids.symmetric_difference(v['bondInfoDict']))
for k, b in v['bondInfoDict'].items():
    e = b['effectId']
    rows = v['effectBuffInfoDataDict'][e]
    keys = [p['valueStr'] for r in rows if r['key'] == 'env_gbuff_new'
            for p in r['blackboard'] if p['key'] == 'key']
    print(k, a['autoChessData']['bondInfoDict'][k]['isPower'], b['activeType'],
          b['activeCondition'], b['activeConditionTemplate'], b['activeParamList'],
          b['noStack'], v['effectDescParamDataDict'][e]['bondPhaseCountList'],
          e, [(x, x in t) for x in keys])
PYTHON
```

- 从 `bondInfoDict[bondId].effectId` 取同键的 `effectInfoDataDict.effectDesc`，与成员文案 `desc`、`effectDescParamDataDict` 的显示参数和阶段对读。核对 `effectBuffInfoDataDict` 全部条目及黑板，沿环境键查模板的 `eventToActions` 和显式创建链。后缀直接拼到所列模板名。仅同名的辅助模板作旁证，不能据此确定分发、触发间隔、刷新或撤销时机。
- 以下路径均相对 `zh_CN/gamedata/`。另查 `excel/range_table.json` 的 `1-1`、`x-4`、`x-5`，`buff_table.json` 的 `weak[limit]`、`damage_resistance[inf]`，以及 `levels/enemydata/enemy_database.json` 的 `enemy_9025_aclts`、`enemy_9026_acltm`。模板名沿用实际活动前缀。
- 26 项均有 `isActiveInDeck=false`。计数区域看 `activeCondition`。前 22 项均为 `BATTLE`，除绝技外均为 `BOARD`。成员过滤多见 `_considerManiShip=true`，无法由开关还原调和替代及去重规则。人数或层数门槛均含等号，属性百分比为增量，伤害倍率为直接乘数。显示格式不证明计算取整或限幅。
- 本版 `effectInfoDataDict` 有 34 条 `bondeffect_*`。26 项未引用的后缀为 `yan`、`sargon`、`laterano`、`kazimierz`、`kjerag_2`、`siracusa_2`、`victoria_2`、`egir_2`。训练另查 `trainingData` 覆盖表。

## 核心盟约

十项均为 `count_threshold_upward`、`activeCount=3`、`activeParamList=["3"]`、`noStack=false`。展示为 `PEOPLE_COUNT [3,6]`。强化黑板 `power_bond_char_cnt=6`，文案要求在场 6 名不同的对应干员。未见第三档。L 是本盟约层数，与人数、临时增益层数分开。T 为各节所列主环境键。

### 炎 · yanShip → bondeffect_yan_2

- T=`act3autochess_bond_eff_yan`。ON_BUFF_START 筛炎干员，人数 ≥6 时创建 UNIQUE、上限 1 的 T_power。T 的 ON_BUFF_TRIGGER 检查层数变化，ATK MULTIPLIER 加成 `0.23+0.009L`。
- T_power 在 ON_AFTER_OUTPUT_DAMAGE 对 MODIFIER_TARGET 施加随机元素损伤。检查伤害取消状态，ADDITION 筛选后接 IfNot，未启用伤害类型或连续标志筛选。文案“每次攻击”不能直接等同攻击起手或仅普攻。每次读取层数，比例 `min(10,0.20+0L)=20%` 攻击力。RandomSetter 转整数，element_type_min/max 为 1/6，端点、概率、具体元素表及多段结算次数未证。
- 第二环境键 `T[enemy]` 单独施于全场敌人。启动时当前区域最大炎人数 <6 即结束，触发时取区域最大炎层数，玩家索引来自黑板。EP_BREAK_RECOVER_SPEED 加成 `min(30,0.80+0.015L)`，提高敌方元素爆发恢复速度，非提高损伤量。上限 30 为比例值。

### 萨尔贡 · sargonShip → bondeffect_sargon_2

- T=`act3autochess_bond_eff_sargon` 在模板表无同键项。按文案、展示参数与黑板，每名萨尔贡干员开技能使所有萨尔贡干员攻速 +12，持续 `5+0.22L` 秒，最多 25 层即 +300。精确回调、每层独立计时或刷新未证，不借用 act1/act2 模板。
- 另两环境键 P=T_power 和 `P[tile_listener]`。P 启动筛本阵营且 ≥6，挂 act3autochess_bond_sargon_range。ON_SKILL_START 启动范围能力，用 FindNearestTileInRangeToBB 在攻击范围找最近 WALK_ONLY 格，带 sand 标志，按控制器 UID 转交行列给 `P[tile_listener_trigger]` 附着监听。ON_SKILL_FINISH 中断范围能力。监听端 ON_AUTO_CHESS_MODE_CHANGED 校验 trap_ac_controller_mark 和 ≥6。文案每次造一格，未证重复格处理和流沙寿命，技能结束不能直接推为清除地面。
- `P[tile_buff]` 系列旁证，文案对象是流沙上的敌人。[creator] 检查重复，[leave] 减 creator，[checker] 约每 0.3 秒检查，结束时派生效果随之结束。下列效果各取玩家层数。
  - [slow] 约每 0.3 秒检查层数或 aura_buff 变化。迟钝参数 `min(0.6,0.2+0.00025L)`，技能范围光环存在时封顶后再加自身一次，未见二次截断。每层为 0.025 个百分点，最终移速下限未证。
  - [mag_damage] 首次与周期均按活动黑板 5 秒，法伤 `min(100000,5000+25L)`，束缚 1 秒。模板默认首跳/周期 10 秒、束缚 3 秒，活动提供 interval、first_trigger_interval、unmovable_duration，文案与活动值一致，实际覆盖过程未验证。
  - [mag_damage_2] 首次及周期 1 秒，目标有 `P[aura_buff]` 才造成 `min(100000,1200+8L)` 法伤。两路由 checker 同时创建，5 秒一路无光环排除条件，束缚只在该路。均为 MAGICAL、BUFF、noSourceDamage、isEnvDamage，伤害值须 >0。

### 维多利亚 · victoriaShip → bondeffect_victoria

- T=`act1autochess_bond_eff_victoria`。ON_BUFF_START 读装备总件数 E 与进阶件数 G，E=0 结束，否则筛维多利亚。ON_BUFF_TRIGGER 随层数更新，ON_OUTPUT_DAMAGE 乘 `1.25+0.008L`，与件数无关。未证中途换装会重读。
- ON_BUFF_LATE_ENABLE 人数 ≥6 时 ATK MULTIPLIER 加成 `0.4E+0.4G`。进阶每件合计 +80%，普通每件 +40%。
- 独立 bond_layer_added_reward_equip，每 25 层从 pool_equip_vict 获 1 件随机特殊效果的维式重锤。无 6 人条件。池权重与一次跨多档的派发行为未证。

### 谢拉格 · kjeragShip → bondeffect_kjerag

- T=`act1autochess_bond_eff_kjerag`。启动筛谢拉格，触发更新层数倍率。ON_OUTPUT_DAMAGE 检查 MODIFIER_TARGET 的 COLD、FROZEN，命中分支乘 `1.35+0.01L`，否则乘 1.25。IfElse 互斥，不连乘，未启用伤害类型限制。
- 独立 bond_layer_added_reward_equip，每 100 层从 pool_equip_kjeragbond2 获 1 件谢拉格不融冰，无 6 人条件。跨档结算未证。
- `T[env]` 旁证，ON_BUFF_TRIGGER 检查 trap_ac_controller_mark 和人数 ≥6，创建 `T[storm]` 后结束自身。活动键 `bond_eff_kjerag[storm]`.interval=25，与文案每 25 秒一致，首跳未证。风暴触发读取层数（assignAllPlayerIndex=true，合并算法未知），cold=`20+0.1L` 秒，向当前地图层 ENEMY、ALL 运动类型施加 c2e_cold。没有直接施加冻结的动作。主模板未显式创建 [env]。

### 阿戈尔 · egirShip → bondeffect_egir

- T=`act1autochess_bond_eff_egir`。同名辅助 `T[max_hp]` 筛阿戈尔并随层数更新 MAX_HP MULTIPLIER 加成 `0.35+0.01L`，与展示一致，主模板未显式创建该辅助项。
- 文案战斗开始依次吞噬身前一格干员，阿戈尔之间优先对更靠左和靠上的干员发起，具体排序算法未证。T 在 ON_AUTO_CHESS_MODE_CHANGED 创建 `T[eat_mark]`，ALLY、排除自身，常规范围 1-1（excel/range_table.json 为自身和前一格），egir_band_equip 分支另有 x-5。事件名本身未限定模式切换方向。
- 标记启动检查自身、同源标记、卡 UID 与 eat_calculated，读取目标原始 ATK、BLOCK_CNT 累加至来源共享黑板。目标属阿戈尔还有继续创建标记的分支。T 触发时攻击用 FINAL_ADDITION，阻挡用 ADDITION。另见 egir_band_equip_extra 条件下的原始生命路径，不能写成常规吞噬也继承生命。链式冲突、次数与重置细节未证。
- 标记 ON_BUFF_LATE_ENABLE 以 egir_bond_added 防重复触发 AutoChessTriggerGarrisonAbility，黑板 bond_by_id / egirShip / by_charlevel，文案增加被吞者等阶对应层数。之后 FixedValueDamage 对被吞者造成 5000 物理伤害，BUFF、ignoreForSp、skipModifierEvent。未见先击杀才继承或加层的条件，不能写成必死或真实伤害。
- 6 人仅门控复活。ON_OWNER_FINISH 排除 MOVE_LIKE_RESPAWN_SELF，检查 reborn_mask、人数 ≥6，按 SIDE_A/B 分别检查 AUTOCHESS 全局 free_respawn_cnt_a/b <3 并递增，respawn_time 与 cost_scale 置零，卡牌增益至 UNTIL_NEXT_SPAWN，设置 reborn_mask。文案前 3 名阿戈尔首次被击倒立刻复活，每侧共享 3 次，非每人 3 次。跨波重置、复活血量及其他离场原因未证。

### 叙拉古

`siracusaShip → bondeffect_siracusa → act2autochess_bond_eff_siracusa`。同版本另有 bondeffect_siracusa_2 指向 act3，当前入口未选它。

- ON_BUFF_START 筛本盟约干员，按层数创建限时 [buff]，持续 32+0.4L 秒。子模板启动时攻速加 25+0.8L 点（ADDITION）。6 人时派生 INVISIBLE，随父效果结束。未见持续重算这两项。
- 文案为隐匿期间及脱离后 10 秒。[ex] 另查 ex_bond_char_cnt，值也是 6。启动与 ON_ABNORMAL_FLAG_DIRTY 检查 INVISIBLE，管理唯一 [ex][buff]，退出后用 end_duration。检查的是状态标志。
- [ex][buff] 在 ON_OUTPUT_DAMAGE 过滤取消事件、限定 NORMAL，DicePRD 参数 0.03，成功后读取 L，向该目标追加固定 5000+50L 真实伤害（PURE、ADDITION），并创建 fear，黑板 3 秒。不能写成独立均匀掷骰或任意伤害触发。
- 活动入口仅一条，根及 [buff] 未见直接创建 [ex]。文案和同名扩展模板相符，但如何挂载未证实。

### 卡西米尔

`kazimierzShip → bondeffect_kazimierz_2 → act3autochess_bond_eff_kazimierz`。注意 effectId 有 _2。

- 每有干员部署，ON_BUFF_START 在本盟约过滤前先将 CHARACTER 通道 kazimierz_born 加 1。设累计值为 N，ON_BUFF_TRIGGER 给本盟约干员攻击加成 min(0.20N, 0.50+0.01L)，持续至战斗结束。层数改变上限，单次固定 20%。未核实环境效果对非干员实体的分发范围。
- 6 人 _power 启动及 ON_SKILL_CAST_SUCCEED 均创建 30 秒 [ex_damage]，覆盖模式 EXTEND，重复触发的具体计时算法未核实。ON_AFTER_OUTPUT_DAMAGE 排除取消和 ADDITION，向原目标附加自身攻击力 × min(0.55+0L,20) 的 PURE、ADDITION。未限定 NORMAL，节点默认倍率另为 0.30。
- 仅 MELEE 地面持有者挂 [switch]。ON_OWNER_FINISH 原因为 HP_ZERO 或 HP_ZERO_WITH_NO_SOURCE 时，MarkSwitchWithHand 选整备区最右侧本盟约干员，RIGHT、ORIGINAL。候选 _checkBond=true，_checkBuildable、_checkOriginBuildable、_checkProfession 均 false，不能给候选也加地面限制。文案明确不改变当前盟约激活状态。无候选时处理未证实。

### 乌萨斯

`ursusShip → bondeffect_ursus → act3autochess_bond_eff_ursus`

- 本盟约干员 ON_BUFF_TRIGGER 重读 L，攻击加成 0.35+0.0075L，最大生命加成 0.10+0.003L，均 MULTIPLIER。ON_TARGET_KILLED 击倒其他单位，给本盟约加临时层（_isTemp=true），基础 2，6 人改为 4，非两档相加。另按玩家读取 .ursus_extra_bond_stack_cnt 或带 [power] 的键，正值再加，来源及生效条件未纳入基础值。
- 6 人 _power 每秒检查阻挡，CreateBuffToBlockee 对被阻挡敌人施加 [block_enemy]，启动即造成阻挡者攻击力 × (0.50+0.0025L) 的法术伤害。未见范围溅射。
- ON_TAKE_DAMAGE 排除取消、来源不存活及 PURE。比例 r=min(0.15+0.0005L,1)，DamageScale 的 _isOneMinus=true，即该节点保留 1−r。仅 damage_delta<0 时按实际差值绝对值除以 10 创建 [bleed]，以原伤害来源作 BUFF_SOURCE，disableOverride=true。
- 持续 10 秒，间隔 1 秒，10 次。每次检查来源存活，失效即结束，否则对持有者造成上述固定值 PURE、BUFF，跳过 modifier 事件且 ignoreForSp。文案称生命流失，不能据此把原始真实伤害也纳入转化。未确定与其他减伤的结算顺序。

### 伊比利亚

`iberiaShip → bondeffect_iberia → act3autochess_bond_eff_iberia[enemy]`。活动只列敌方入口，未以 [char] 系列推定弹道。

- 文案涵盖本盟约干员或炼金单元。敌方 ON_TAKE_DAMAGE 排除取消、ADDITION。先检查 MODIFIER_SOURCE 存活，失败才检查 MODIFIER_ORIGINAL_SOURCE 存活，各自再筛 iberiaShip。炼金单元如何映射来源未证实。目标上按来源检查 [enemy_cd]，已有则拦截，否则建约 0.2 秒标记，后续叠层和弹射均在此检查后。
- [enemy][dot] 按来源独立 STACK，最多 10 层，10 秒，首跳和间隔均 1 秒。每跳按来源攻击力 × (0.11+0.0006L) × 该效果层数造成法术伤害，6 人 is_power 时再乘 2。来源存活分支缓存攻击力，失活分支在缓存为正时走 NoSourceDamage，不能断言离场即清除。
- 同一强化档另加 [enemy][speed]，移动速度 FINAL_SCALER 每层 −4%，最多 20 层即 −80%，持续 10 秒，跨来源共享。两类 STACK 都配置满层刷新、到期全清。减速层数独立于伤害层数。
- 强化后检查 iberia_p_damage 标记以防再弹，位置在叠伤、减速之后。Dice 概率 0.20+0L，AOEDamage 以受击者为中心排除自身，从附近敌人随机选至多 1 个（damage_target_cnt 默认 1），造成来源攻击力 × 3 法术伤害，SPLASH，附上述标记。黑板 range_radius=1.7，节点 _radius=1.0，未证实覆盖关系，实际半径留待核实。

### 莱塔尼亚

`lethaniaShip → bondeffect_lethania → act3autochess_bond_eff_lethania` 和同名 `[enemy]` 两条，后者用带前缀的同值参数。

- 本盟约干员及 [summoned] 召唤物 ON_BUFF_TRIGGER 攻击加成 0.30+0.01L。敌方 [enemy] 在 ON_OWNER_FINISH 检查 HP_ZERO、HP_ZERO_WITH_NO_SOURCE 或 FALLDOWN，直接创建 [summoner]。另有 [enemy][stripbb] 写入玩家索引并创建 [enemy]，其上游挂载未核实。不要求本盟约击杀。
- 6 人另有我方 ON_OWNER_KILLED，检查相同三种原因，亦调用 [summoner]。文案写我方干员，根模板却在本盟约筛选成功分支才创建 _power，失败分支 FinishBuff。未证实其他盟约干员也会挂载。该路径共用大小判定，不能仅凭“额外召唤一个小节”断言必出小型。
- [summoned] 开始和结束按玩家索引更新 AUTOCHESS 通道 .`bond_eff_lethania[summon_cnt]`。[summoner] 的人数和层数节点分别启用当前区域最大值，不能由此推断召唤计数也跨玩家合并。召唤前要求计数严格小于 10，6 人提高到 20，共用上限。召唤概率 min(1+0L,1)。基础在附近生成“一个小节” enemy_9025_aclts，6 人以 min(0.30+0.001L,1) 概率替换为“一个乐部” enemy_9026_acltm。未核实具体落点。
- 对照 levels/enemydata/enemy_database.json 的名称及 talentBlackboard。乐部 Aura 与 `acltm[atk-spd]`、`acltm[atk-spd-core]` 对应，筛 lethaniaShip 干员，攻速加 20+0×floor(L/10) 点，与 effectDesc 一致。10 是计算步长，没有新增解锁档。多乐部光环能否叠加未证实。两种单位都有 Bleeding.hp_ratio=0.15、interval=1，`aclt[bleeding]` 有最大生命比例 PURE 节点，未核实实际挂载及存活时长。

## 两人激活的七项附加盟约

各节列 bondId 和后缀 X。`effectId=bondeffect_X`，环境键均为 `act1autochess_bond_eff_X`，与模板逐项匹配。方括号表示同族后缀。

- 七项均为 BOARD、count_threshold_upward、activeCount=2、activeParamList=["2"]、BATTLE、isActiveInDeck=false、noStack=false。基础激活需在场计数达 2。本节 N 为文案所指在场不同本盟约干员数，L 为模板读出的本盟约层数。人数阶段 PEOPLE_COUNT=[2,3]，层数阶段 STACK_COUNT=[0,40] 或 [0,50]，其中 0 不取消基础激活要求。增强比较均含等号，助力另走局外效果键。
- 公式按 CalculateBlackboardValueViaParams 的乘加参数列出，非负层数下取绝对值不改变结果，无取整或显式最大值键。两种概率的 descParamMax=1 属显示参数，骰子内部限幅未证。属性百分比列增量。
- 下文事件名省略 ON_ 前缀。

### 精准 · preciShip / preci

- BUFF_START 对非精准者检查 CheckBuildableType=RANGED 和 N≥3，未通过则 FinishBuff。远程判据为部署类型，未按职业或射程过滤。
- BUFF_TRIGGER 给持有者 ATK 倍率增量 10% + 1.2%×L。N≥3 时精准与所有远程均享受该加攻和两项穿透，DEF_PENETRATE、MAGIC_RESIST_PENETRATE 各 ADDITION 0.3，详细文案为无视各 30%，不能写成固定减 30 点或敌方全局减防。is_power 标记防重复。未见第二层数门槛或同一实例内降档撤销节点。

### 迅捷 · swiftShip / swift

- SKILL_FINISH 读层，p=0.20+0.0035×L。仅一个 Dice(real_prob)，之后第一段 IfElse 检查 TARGET 是否迅捷，成功 ModifySp +12。AlwaysNext 后第二段 IfElse 只查 L≥40，给本次技能结束者 +15，无盟约过滤。两次均 spMask=ALL、forceFlag=true。
- 模板为共用一次骰判，未配置第二次独立抽取。40 层时 p=34%，命中后迅捷者两笔合计请求 +27，其他人 +15。实际入账受技力处理影响。“所有干员”表示各自在技能结束时有机会，未见向全队广播。

### 灵巧 · skillfulShip / skillful

- BUFF_START 用 skillfulShip 范围过滤，x-4 外 FinishBuff，内再以 x-5 标记 in_normal_range。范围表 x-5 为中心和正交四邻，x-4 为中心及八邻。两个范围均含自身。
- BUFF_TRIGGER 读层，L<40 需普通范围标记，L≥40 覆盖整个 x-4。ATTACK_SPEED 加 10+L 点，40 层为 +50。增强仅扩范围，未见按相邻灵巧人数乘算。范围判断位于开始事件，位移后重算与多个实例覆盖规则未证。

### 坚守 · steadShip / stead

- 主模板 BUFF_TRIGGER 给所有干员 MAX_HP 增量 25%+1.2%×L。以下两项共用 N≥3 阈值，无另列层数门槛。
- [other] 在 BUFF_START 排除坚守者，BUFF_TRIGGER 达人数置 is_power。TAKE_DAMAGE 通过标记后 AutoChessDamageSplit(checkBondId=steadShip)，再 DamageScale(isOneMinus=true，未启用伤害类型或施加方式过滤)。黑板 damage_resistance=0.4，文案为非坚守所受伤害的 40% 由所有坚守平均承担，总计 40%，原受击者留 60%。具体结算阶段、舍入及分摊能否再触发反伤未证。
- 主模板 BUFF_START 检查坚守身份及人数后创建 [ex]。其触发间隔约 0.3 秒用于计算 real_damage_value=850+10×L。TAKE_DAMAGE 检查无派生 [cd] 后创建 0.2 秒 [cd]，向 MODIFIER_SOURCE 先 CreateBuffById(`weak[limit]`)，再 FixedValueDamage(MAGICAL，noSourceDamage=true)。同一冷却检查位于两动作之前，不能把计算间隔当反伤冷却。未见全队共享冷却配置。
- 详细文案与黑板 `weak[limit]`=5、damage_scale=1.4 对应 5 秒 40% 脆弱。战斗模板表无同名独立键。根部 buff_table.json 将 `weak[limit]` 映射到 `damage_scale[input]`，overrideKey=`weak[bonus]`、overrideType=DEFAULT、maxStackCnt=1。与其他脆弱的竞争结果及本次反伤是否受益未证。固定伤害节点还列 multiplierKey=cnt、atkScaleKey=atk_scale，活动黑板未给这两值，公式仅指面板及 real_damage_value。

### 助力 · deputShip / deput

- BUFF_TRIGGER 全体 DEF 增量 15%+1.2%×L。再部署时间固定 -30%（respawn_time=-0.3），OWNER_FINISH 创建比例卡牌 Buff，UNTIL_NEXT_SPAWN。此项无三人要求。
- 效果列表另有 bond_activated_add_layer(layer=2,count=3,bond=deputShip,more_layer=4)。按文案在休整期结束时对当前所有已激活盟约各加 2 层，N≥3 改为各加 4，非累加至 6。未列排除自身。此键未匹配战斗模板，具体结算先后未证。

### 突袭 · raidShip / raid

- 文案归纳为 10 秒未攻击或技能就绪且范围无敌时保留技力，立即再部署到地面敌人周围。配置模板有多条路径，不能给所有路径统一补同一范围检查。主、[attack]、[skill] 开始时均过滤突袭身份。
- [attack] 在 BUFF_LATE_ENABLE 及 AFTER_ATTACK 创建 [attacked]，时长 no_attack_duration=10 秒，覆盖 EXTEND。BUFF_TRIGGER 检查无该标记，随后为 IfTarget(checkTargetAlive=true,motionMask=ALL)，AssignCurSpToBB(sp,isRatio=true)，AutoChessRebuildCharacterOnTile。此处无显式 IfNot 反转 IfTarget，也无 CheckHasEnemyInRange，无法仅由节点名确定与文案“无敌人”的等价关系。
- 主 BUFF_TRIGGER 先检查战斗中。非 PASSIVE 分支要求 CheckCharSkillAvailable、技能不在生效、CheckHasEnemyInRange 取反。其 useAttackRange=false，范围 1-1 仅含 (0,0)、(0,1)。PASSIVE 分支检查无 [spawn] 后重建，未见同样的范围检查。
- 主 SKILL_START 在战斗中、AUTO、无 [spawn]、CheckBlocked 取反后创建 UNIQUE 派生 [trig]，约 0.3 秒间隔且等待首间隔。其 BUFF_TRIGGER 检查战斗中后尝试重建。SKILL_FINISH 结束该派生模板。未见 [trig] 内再次判空。
- 重建节点均为 rangeId=1-1、ENEMY、WALK_ONLY，并创建耐久 [spawn]，模板 `modify_sp[ratio]` 在 BUFF_START 按比例修改技力。未攻击路径记录当前比例，主模板与 [trig] 的 [spawn] 显式 sp=1。选敌排序、落格冲突、重建继承细节未证。
- [skill] BUFF_TRIGGER 检查 CheckCharSkillAffecting 后给 ATK、MAX_HP 各 +25%+1%×L，攻速基础及每层均 0。战斗中 SKILL_FINISH 将三项值键设为 none 并重置层数缓存。文案“期间”有技能生效检查，未见要求先成功重建或常驻加成。
- [all] 独立判 L≥50，全体 ATTACK_SPEED 固定 +50，无突袭身份、技能中或重建成功检查。

### 不屈 · indomShip / indom

- [lowland] BUFF_START 置共享 reborn_mask=0，CheckBuildableType=MELEE，非地面结束。OWNER_FINISH 计算 p=0.18+0.004×L，用 DicePRD，prdKey 为该子模板全名。命中写 respawn_time=0、cost_scale=0，创建 UNTIL_NEXT_SPAWN 比例卡牌 Buff，置 reborn_mask=1。文案为地面干员被击倒概率立即重新部署，未限定不屈成员。原位自动落地、血量及技力继承未证。
- 主 BUFF_FINISH 单独检查 MELEE、N≥3，AutochessCreateBuffToSpecifiedChar 无盟约过滤且 excludeOwner=true，向场上其他干员施加 [sp]，`modify_sp[start]` 在 BUFF_START 按 sp=5 加技力。未检查 PRD 命中或 reborn_mask。黑板 power_bond_stack_cnt=0 未参与此判定。文案“被击倒”与模板结束事件的具体映射未证，不能据此扩展到主动撤退或清场。

## 特殊计数与范围效果

五项均为 BATTLE、isActiveInDeck=false。除绝技外均为 BOARD，成员过滤 AutoChessFilterCharacterBondIds 均看 BUFF_OWNER 且 _considerManiShip=true，特殊身份如何折算未见节点内部实现。除独行外均向上计数，首档为 2。前三项 noStack=true，后两项 false。本节 S 为对应盟约层数，人数另计。静态模板只证明事件挂点，不证明人数变化会即时重挂或撤销。


### 协防干员

emptyShip → bondeffect_empty → act1autochess_bond_eff_assis。count_threshold_upward [2]，无第二人数档。

- ON_TAKE_DAMAGE 对持有者无身份判断，文案为所有干员。DamageScale 仅 PHYSICAL_AND_MAGICAL，oneMinus=true，damage_resistance=0.2，即物理、法术承伤乘 0.8。节点 _isStackable=false。未覆盖真实伤害。
- ON_BUFF_START 先筛 emptyShip，再按 _filterGolden 分支写 damage_scale。普通成员取 damage_scale_normal=1.2，精锐成员取 damage_scale_extra=1.4，非成员写 0。ON_OUTPUT_DAMAGE 仅非零执行 DamageScale，无伤害类型或施加方式过滤。倍率是提升至 120% 或 140%，两档互斥。精锐判断针对输出者，无额外人数条件。

### 独行

soloShip → bondeffect_solo → act2autochess_bond_eff_solo。count_threshold_downward [1,2]，activeCount=1，文案限定恰好一名独行在场，第二名起整项失效。其他身份干员不占此名额。模板本身没有再次判断人数。

- ON_BUFF_START 非 soloShip 走 FinishBuff。成员对自身 ATK、MAX_HP 各加 MULTIPLIER 0.6（atk、max_hp），没有直接回复当前生命的动作。
- ON_BUFF_LATE_ENABLE 对自身 ModifySp，sp=15，固定值，_forceFlag=true、_spMask=ALL、_dontCheckSpType=false。文案“初始技力”对应此事件加值，无改技力消耗动作。重新启用次数及溢出处理未证。

### 绝技

suntShip → bondeffect_sunt → act2autochess_bond_eff_sunt。原键拼作 sunt。BOARD_ALL_CHESS / count_threshold_upward_golden [2]，noSelect=true、chessIdList 为空，PEOPLE_COUNT [2,5]。全体在场干员的精锐状态都计入，受益者限精锐。

- ON_BUFF_START 先筛精锐持有者，AutoChessAssignChessCntToBB 写 char_cnt（_assignGoldenChess=true、_assignSameId=false）。达到 power_char_cnt=2 时自身 ATK 加 MULTIPLIER power_atk=0.3。不能单凭 sameId 开关断定同名去重算法。
- ON_AUTO_CHESS_MODE_CHANGED 读取已有 char_cnt，达到 ex_char_cnt=5 时 ModifySpData 仅更新自身技力消耗（_onlyUpdateSpCost=true、_updateSkillSpCostMin=false，_updateSpCostViaMaxRatioKey=sp_ratio=0.7）。即消耗降 30%，无攻加成撤销节点。该事件未重数或重筛精锐，取整、最低值和已有技力处理未证。

### 聚合

docShip → bondeffect_doc → act3autochess_bond_eff_doc。count_threshold_upward [2]，PEOPLE_COUNT [2,3]。ON_BUFF_START 为 docShip 成员挂 act3autochess_bond_doc_ability（_atRoot=false）。同名前缀模板 act3autochess_bond_eff_doc[aura] 的参数与显示表三组逐一吻合。未见动态能力定义，能力到该光环的直接引用、触发间隔和筛选细则未证。

- 光环 ON_BUFF_TRIGGER 从 BUFF_SOURCE 读 docShip 层数 S、人数及 ATK A（_useRawValue=false）。受益者为 BUFF_OWNER。文案限定该来源攻击范围内我方单位。两项均为每秒属性 ADDITION，不等同于每秒发出一次治疗事件。
  - HP_RECOVERY_PER_SEC = A × (0.16 + 0.0012 S)，对应 heal_base、heal_per_stack。
  - EP_RECOVERY_PER_SEC = A × (0.08 + 0.0006 S)，对应 ep_heal_base、ep_heal_per_stack，回复元素损伤。
- 仅人数 ≥ power_bond_char_cnt=3 时计算 damage_resistance = 0.15 + 0.0008 S（damage_res_base、damage_res_per_stack）。先 FinishDerivedBuff，再给持有者从黑板创建 `damage_resistance[inf]`，随父结束。人数不足分支未见主动清除，后续 AlwaysNext 仍接两项回复。三式均未配置取整或显式上限。
- 根部 buff_table.json 的 `damage_resistance[inf]` 指向模板 damage_resistance，INFINITY、overrideKey=`damage_resistance[bonus]`、maxStackCnt=1、priorityBBKeys=[damage_resistance]。ON_TAKE_DAMAGE 仅物理、法术乘 (1−damage_resistance)，_isStackable=false。文案庇护写“所有干员”，与回复的“我方单位”有别，光环内未见独立干员筛选。召唤物实际待遇、多来源回复叠加及庇护择优规则未证。

### 奥术

arcaneShip → bondeffect_arcane → 两条独立 env_gbuff_new。count_threshold_upward [2]，PEOPLE_COUNT [2,3]。文案明确强化要求 3 名**不同**奥术干员，两模板均用 power_bond_char_cnt=3，计数节点内部去重未证。

- act3autochess_bond_eff_arcane 在 ON_BUFF_START 对非成员 FinishBuff。成员自身人数 ≥3 时挂 act3autochess_bond_mag_power[immune_invisible]（原键为 mag，_atRoot=true）。文案为各奥术干员攻击范围内敌人隐匿失效。未见能力定义，不能扩写为全场反隐或永久移除。
- 基础追伤独立于三人判断。ON_AFTER_OUTPUT_DAMAGE 开启取消过滤，另对攻击类型 ADDITION 取反，阻止附加攻击递归。未开启伤害类型、持续标记或普通攻击限定，不能把未启用的 ELEMENT、IS_CONTINUOUS 字段当过滤条件。每次从持有者读 S，atk_scale=abs(atk_base + atk_per_stack × S)=|0.2 + 0.004 S|。AdvancedApplyDamage 从 BUFF_OWNER 对原 MODIFIER_TARGET 追加一次该攻击力倍率的 MAGICAL，攻击类型 ADDITION，_applyWay=ALL、_skipModifierEvent=false。基数为攻击力，并非原伤害量。
- act3autochess_bond_eff_arcane_power[enemy] 在 ON_BUFF_START 强制初始化降抗修正 D=0，当前区域最大奥术人数 <3 即 FinishBuff。人数及层数读取均启用 autochess_player_index 黑板和各自的区域最大值开关。文案为场上所有敌人，无攻击范围限制。
- 每个敌人 ON_TAKE_DAMAGE 开启取消过滤，掩码 ANY_ATTACK_EXCEPT_ELEMENT，无来源、攻击类型或施加方式限定。故文案“每次受到伤害”有元素例外，来源不限奥术成员，亦未排除 ADDITION。追伤未跳过修饰事件，但具体派发顺序及本击是否已享受降抗未证。
- 每次取区域最大层数 S，L=max(−100, −30 − 0.05 S)（magic_res_max_min、magic_res_max_base、magic_res_max_per_stack）。仅 D>L 时更新 D=max(L,D−1)（magic_res_add=−1），以 D 作自身 MAGIC_RESISTANCE 的 ADDITION。限制针对累计修正量，非敌人最终法抗下限。每次减 1 点，层数只改变上限。显示占位 {1:0}，运算节点无取整，勿按显示整数截断。

## 调和与整备区计数

四项均为 `count_threshold_upward`。以下依据活动规则键、文案与显示参数。未由这些键核实服务端执行顺序。

### 调和

`maniShip → bondeffect_mani`。MANI、BOARD、1 人、noStack=true，阶段 NONE。仅有 `other_bond_add_trigger_cnt(count=1)`。文案限定场上核心盟约激活人数 +1，调和干员享受已激活核心盟约效果。多人调和是否叠加、已有同一身份是否重复计数、能否补足六人档均待核。

### 远见

`visiShip → bondeffect_visi`。ALL、BOARD_AND_DECK、2 人、noStack=false，STACK_COUNT [80,150]。远见、奇迹、投资人三项的文案都明确整备区成员可参与激活。

- `bond_layer_gain_coin(layer=10,count=2)` 每叠加 10 层获得 2 资金。展示阶段未列这一周期。
- `bond_goods_disc_tier2(layer_list="80,150",bond=visiShip,discount=1)` 首次达到两档各使远见干员购买价格永久降低 1 资金。一次跨多档的派发及与其他折扣的顺序未证。

### 奇迹

`miraShip → bondeffect_mira`。ALL、BOARD_AND_DECK、2 人、noStack=false，STACK_COUNT [0,100]。

- `bond_refresh_shop_next_free` 在刷新调度中心时决定下次刷新免费。显示公式为 `min(1, baseprob + prob × L) = min(1, 0.18 + 0.0025L)`，L 为奇迹层数。另有 `probk=0.25` 未列入显示公式。[PRTS 的观察](refresh.md#客户端与第三方证据)是刷新后免费次数为零才抽取，服务端抽样过程未核实。
- `bond_layer_shop_same_tier(layer=100)` 文案为首次达到 100 层后刷新至少出现一名与调度中心同级的干员。[格位与顺序对照](refresh.md#三种刷新效果同场)中，PRTS 记录为最右格，第三方模拟器假定为首个未售干员格。池内无货时的行为未证。

### 投资人

`investShip → bondeffect_invest`。ALL、BOARD_AND_DECK、3 人、noStack=false，STACK_COUNT [0,100]。两条 `bond_layer_char_garrison_bonus` 均限定 `event=SERVER_GAIN`，`(layer,count)` 分别为 (0,2)、(100,3)。按文案，干员“获得时”特质每次共触发 2 次，达到 100 层改为共 3 次。没有其他事件键。购买入队、合成移除材料与判人数的先后未由此表确定。
