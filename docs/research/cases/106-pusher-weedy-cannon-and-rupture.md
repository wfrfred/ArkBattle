# 106. 推击手：温蒂、水炮装置与移动创伤

国服当前 Windows x64 静态客户端（2026-12-11），未启动战斗、未查活跃热更。配置、帧时序、原生选段及复查见[证据批次](../evidence/b7-pusher-20261211/README.md)。对照 [PRTS 温蒂](https://prts.wiki/w/温蒂)、[工程蓄水炮](https://prts.wiki/w/工程蓄水炮)，同批所选 [Case105](105-hookmaster-harpoon-and-vortex.md) 已核无源预计算与真实伤害来源分离；不重复定义距离公式。原生事实 N、项目取舍 D、推断 I 分列。

## 分支和推击

- N：pusher（阿消、食铁兽、见行者、温蒂），可部署远近两类地格，普通攻击即地面近战直伤，当前额定阻挡数作为最大选敌额度（最低 1），自身实阻优先（可在普通范围外、可空中）；不把所有非阻挡者排除。温蒂挡2、1.2s，1-1（自身及前一格），Default/Attack 的 _limitedMaxTargetNumToBlockedCnt=1；S1 同预算。实际动画普攻 36F、第16F输出，S1 36F、第14F输出。
- N：PUS-X 的现有消费者返高台部署费；PUS-Y 给同时阻挡不少于2个敌人的来源基础力 +1。温蒂两套模组不同，不互叠。Y 的实际 BlockedToggleChecker useBlockAsMin=1、cnt=2，沿 [Case77](77-duelist-recovery-and-transformation.md) 已核计数契约（该字段把黑板门槛用于最小计数而非额定阻挡数）。S1/S2/S3 及炮普攻实际附件均为 `knockback[dir]`；该模板 _useSourceDirection=true、_decreaseForceLevelWhenNotInDirection=2。沿 [Case15](15-locomotion-native-semantics.md#2026-11-18-补核推拉失衡和地形) 规则实时采样施力者基础力、当前双方位置和方向、目标重量；面向扇区且距离>0.25格沿正面，其他情况按连线且降两档。此处不能用弹道飞行方向代替施力者面向。当前 #101472 0x1811bd7bf 源对象不可取得时跳退出，不是默认0力推；存活检查不在该节点，符合既有弹道 Ref 生命周期政策。无需新施力原语，内容通过 `push` 传该次修正力和方向。
- N/I：伤害附件先于主伤的普通命中链已由 [Case27](27-attack-additions-and-damage-events.md) 证实。推击产生立即失衡/脱离阻挡，故不能在整轮锁定后预计算全部目标的 Y 力级，应用各笔输出时读取真实状态，依项目普通逐项结算。S1 还有独立晕眩，二者不以伤害值倒推。

## S2/S3 与装置

- N：S2 自动永久切模式，开场 Skill_2_Begin 7F，攻击间隔 +220%乘区、ATK加算乘区，范围前伸，基础力档 −1/0/+1。S2 攻击实际 _maxNum=1，不使用阻挡数预算；其 projectile_weedy_s2 追踪速10、单次到达半径0.9地面群伤，溅射列表排除主目标，主目标由主弹命中保障；整体每目标一次。动画 Skill_2_Attack 30F、第6F发射。以实际弹道命中时推击及普通物理公式，非攻击释放时群体直伤。
- N：S3 无目标也可消耗发动，不空发弹。本人标称 35F 第10F 发射，实际 _timeMode=1 固定；技能 4-1（自身及前4格），合格地空通常仇恨，追踪速8、到达溅射半径1.2，先附推击+移动创伤再普通法伤。等待已发 projectile invalid 才收尾，技能占用不等于 DOT 期限。S3 自身安装 `trigger_token_skill_within_range` 的开始事件查所属 token；#102094 0x1811f0de5 至 0x1811f0e7d 使用双方格坐标曼哈顿距离而非欧氏距离，阈值由黑板输入（S3 dist=1；与社区四邻格及 T2 的 x-5 一致，I：同正交相邻格含中心但普通占格不重叠），直接 RemoteTrigSkill。不是要求温蒂先命中、先有目标或水炮正攻击同敌。
- N：水炮 category=装置、卡 UNIQUE、有限供给、人口0、阻挡0；两类空格部署，5费、离场后35s再部署，精一15s／精二20s自动销毁，亦可手撤，返还普通半费规则仅适用于手撤；源离场 `die_to_kill_token` 清场，初始/结束补牌使用 charge_token 标准。炮攻击 2.4s，3-2（自身及前三格），单体最近地面敌人；追踪速10，force 0，精二基础力+1。攻击动画 Attack_Loop 119F、第1F事件，缩放至攻击周期；不是因为素材有 Attack_Begin/End 就额外接两段动作。S3 专属 sktok_weedy_token 由主人触发才用，不能单独手动免费开；26F第10F发射，最近地空敌人，范围4-1且独立从炮的面向和空间选取，炮自身是施力来源。社区明确伤害 ATK 采用温蒂而非炮面板，技能等级跟随主人，本体和水炮各有弹体，两个力档各自读取，不合并成一笔高力推击。武器一技能和二技能不触发炮 S3。
- N：T2 炮上安装 base_force_level=1；x-5 是中心和四邻格，periodic_sp 只给所属温蒂（每3s +1），离开接触/移除光环结束精确子项；非永久增加自主回技，技能阻回正常适用。X2/3 的炮光环对温蒂的同一接触条件分别给 ATK+15/20%、间隔2.5/2s，非炮自身加ATK。Y2/3 修改 token 冷却 −5/−8s；一级 Y 动态力只给温蒂，不转移给炮。X1 `return_deploy_cost` 事件13 先判实际 root tile 类型 ALL/RANGED，再 #103592 取 in-field COST×0.5 转整后 ModifyCost；先全额支付后返费，普通撤退返费独立。现 Core entered 已有本次部署 cost 以及 DP.modify；无需新卡费用模板，不以原始静态费用取代。

## 移动创伤的原生覆盖键与项目取舍

- N：温蒂本体 S3 附件 weedy_s_3[rupture]、炮 S3 weedy_s_3_token[rupture]，以及独立干员夜魔 S2 nightm_s_2 均用 templateKey=rupture、overrideKey=rupture、overrideType=3。跨三种来源按目标只保留首项、仅刷新剩余期限（不缩短原剩余期限），不改变首源、首威力、采样基线或周期相位。此身份既不等同各自的 knockback 也不等同钩索X牵引伤；后者使用独立 key 与结束条件。夜魔 S2 专三实际 value=1200，duration=10s、interval=.066；温蒂各级 value=1200、duration=4–8s，interval=.066。
- N：Holder rupture 事件0初始化基线、事件2周期结算、事件1结束再结算。原生采用累计实际距离（自主/受力均可），差值>4格时仅更新基线，0距离不产生实际 HP 扣减。每格固定威力×距离差，真实 BUFF 输出，非随当前来源 ATK、普通攻击倍率、重量或名义推进距离。来源伤害分账与无源公式按 Case105/#22，而不是在这里重定义伤害权限。
- D　[项目裁决 #23](../../architecture/gaps.md#23-移动创伤的跨干员续期) 接受差异，不实现温蒂与夜魔之间的跨干员续期。温蒂和工程蓄水炮共用一个 `EXTEND` 组，续期保留首源、威力、基线和相位。夜魔 S2 独立，两组重叠时分别结算。
- D　按 [Navigation](../../architecture/navigation.md#强制位移) 政策由各 Effect 自采 `Unit.position`，周期约 2 Tick，结束时再采样。单次距离差超过 4 格时只更新基线。沿用 [#22 的公式来源分离](../../architecture/resource.md#固定-request-与当前工作值)，不新增全局距离时钟。
