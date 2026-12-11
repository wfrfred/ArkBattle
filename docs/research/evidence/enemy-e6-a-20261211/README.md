# E6-A（卫戍其余敌人第一片，2026-12-11）
 
原表固定镜像 9a71210244df6a1db918b9637a43418c4727a5fd；活动 AUTOCHESS.act3autochess.V3_1_1 排除训练，59实际顶层关卡、1共享 lookup、36子关。22题定ID（10001 至 10112）与一条件派生10043，实际431行为节点、88递归Holder模板、0失败。实际 manifest 26-11-27-15-08-30-14016618；enm0/1/25/base0同名base，enm2/26、projectiles.c4ef20 和 buff_template_holder.cb7c54 采用hot。原表、配置、Bundle/SerializedFile+PathID、对象SHA、选中节点、模板索引/精确key记录在 config.json、tables.json；纯视觉节点省略。图鉴及 DB 包含明确实际 ID，普通白板10073、1007核实五战术组件而非将图鉴无技能直接等同白板。17个敌只由活动奖励类型/效果-击杀资金直接证明悬赏资格，不等同当场已经生成。10027、10085_2、1007真实SPAWN；10028/29/30由9032派生而非波次，Case109/E1-C已闭合。10040共享lookup无实字段覆盖。未实机、未核 XLua、动态等级或模式注入。

## 关键选择锚点
- 简饲源石虫 StartRun Selector -6831074158333763599、BuffToOwner2463555795925164017、Holder1748：raw3 BLOCK_FREE 3s 与永久跑动 mode/移速×1.5独立；ActionToOwner1496857894997680113 过滤路线。暴走食人花实际 1741→8926/8927 与1743，且 BuffDuringCastingFixed -2033585870322495779/7375973445224140509 真 raw22/8。均沿原 #9 标准限制身份、[Case109](../../cases/109-stronghold-enemy-mechanism-contracts.md)，不把自缚写成敌晕眩。
- **吞噬卡牌身份与可部署、手牌的独立边界**：8926给吞噬者装以受吞者为source的 holder8927；event0 IsCharacter 后 CreateCardBuff(HOLD_BY_BUFF, respawn_disabled=1)、CreateDeckBuff DEVOURED、精确 cardUID、InstantKill(source)；非Character不去锁同样的Card。8927 event1 完成两种卡Buff，只有 1743 正常完成写 reset_spawn_when_finish 时重启再部署。额外体[Case24 §7](../../cases/24-deployment-cost-and-supply.md)已有社区区分；此处实际绑定和定向客户端确认。CardEffectTypeCounter +0x150、state +0x1c0 与 respawnDisabled +0x1d9、timerStopped +0x1da 各独立；#67407 0x1806fc6c6..6dd 按type index查计数；#67362 0x180704888..98a 未隐藏及state1/4/3可手牌，不检查这两CD标志/DEVOURED；普通 UNIQUE state2回收 #67394 0x1806fe97a..9f8 变3并重置普通 timer。#67396 0x180702e44 写 +1d9；#67436 0x1806ff3ac..3b3 respawnDisabled真到f475..484 MarkInvalid，不改state；timerStopped真只跳更新，不能把吞噬等价成停止后接着剩余时间。#100573 0x18117ab4e 查精确Card，ab5b..71 forceRespawningState=false不改state、ab7b ResetRespawnTime(waitFirstPeriod=true)，#67390 0x1807005de 调PeriodicTimer.Reset。补：#26700 0x181e4a6cc..6da 将period/remaining写FP(-1)；#26703/26704 普通Update对<=0夹零返回true，Card.OnTick 0x1806ff3fb..46e 对非QUEUED写state1。若确已MarkInvalid且提前解除未Reset，下一正常Update即就绪；若未经过该Tick则旧timer尚未失效，不概括成提前结束总清CD。普通已吞角色原Unit终止、Card仍存在手牌但不可部署；不是#1另一个移出成员生产者，也不是#9 Unit异常。现Card restriction、supply.setCooldown/setPaused、resolveCooldown及精确Ref共享Content足够。未实测自动战斗特别Card政策。
- 转译基底·α Holder3029 event10 CancelModifier(UNHURTABLE)后查物法。#102696 0x181217332 isDamage，33f..367 仅_filterModifierCancelled(+3a) true才查isCancelled，405..440按damageType；真配置false故取消后仍计物法。B/C/D独立mode，C被动raw3 BLOCK_FREE，非次数盾或HP实损计数；现 beforeReceive 解析type并取消即可。过渡模式与回复/计数归内容。
- 吉兆飞鳞 Holder3675/3676：event30查FROZEN标记、后续周期若FROZEN消失装0.05s stun，属于#20有效冻结身份读侧；3674/3706 conditional package投下10043，技能casting raw22，Mode.mode默认0，未见本模式Fly2覆盖；条件生产而非必现。10043自身真实隐匿/运输配方参[Case112](../../cases/112-enemy-pools-visibility-freeze-and-cardinal-rays.md)。10077实际6043123891828875701生成10073、附3011 IgnoreAllButMoveCp；[Case31](../../cases/31-route-operations-and-state.md)已有精确过滤行为（保留运动、显隐）。
- 10029及10097实际方向受伤用 CheckIfSourceGridPosFaceTargetGridPos(MODIFIER_SOURCE, FRONT/BACK, sameCol NONE) 与 DamageScale physical_and_magical；源列而非弹道位置，现facing/位置与HP接收钩够。10054真实 _passiveBuffs sluggish DEFAULT priority_flag=10，非新异常；10087实际SP max/init5、回复0、技能cost1、层数与累计攻击/移动，非Ammo #17。
- 其余环境依赖：10018 env_017_act35side、10040烟花发射器 trap_186_cnvfwks、10094/97/98/99 env_act43side[shooting] 与 trap_247_crfilm，食人花 trap_173/174/175/176/177果实和锅；选中实际模板/DB/设备索引在摘录，当前96文件与活动不见相应环境对象，不能据此宣称本模式的条件普遍成立。10098同实例复活，非新Unit技能续接。链接图鉴高阶不等于实际生成。

## 复查
从仓库根目录：

    batch=docs/research/evidence/enemy-e6-a-20261211
    python "$batch/extract.py" --out /tmp/e6a-config-replay
    export PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId"
    python "$batch/extract-native.py" /tmp/e6a-native-replay
    python .agents/skills/arkbattle-native-research/scripts/archive.py --batch "$batch"

原生输入指纹、方法本体、entry-only的必要tail、字段布局与精确范围附JSON；没有调用游戏运行时。未扩展新通用Core契约、未改实现/测试、没有build/test/check或提交。
