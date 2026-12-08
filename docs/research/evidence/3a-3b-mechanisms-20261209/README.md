# 3-A / 3-B 特殊机制补证（2026-12-09）

只保留新增通用机制及会改变战术结果的特例，不保存普通养成、全角色扫描、动画文件或完整客户端 dump。D = 实际配置；N = 已查静态分支；I = 推断或项目政策；U = 未闭合。未运行客户端战斗、未核实 XLua 替换；不追逐同帧竞态。

## 来源与选区

- [prefab-selection.json](prefab-selection.json)：12 个安装 Bundle，74 个具体对象的 CAB/PathID、层级、MonoScript 指针、字段选择及对象/Bundle SHA-256；另有这 74 个对象实际引用的 26 个 MonoScript 定义（CAB/PathID、类名、命名空间、程序集及共享 Bundle SHA-256），不保存无关脚本。从实际文件按原调查选择重新读取，与此前解码的选定字段逐一比对相同。乌啾按原先已限定的角色与弹道/技能根重取，验证资格和快照绑定。
- [table-selection.json](table-selection.json)：第三方固定镜像（非官方文档）版本 `9a71210244df6a1db918b9637a43418c4727a5fd`，原始文件哈希、模板键及事件树；另留车尔尼各级末击 trigger 参数。键 `alga_2[taunt]` 是 `alga_2` 中嵌套创建的描述符，并非独立顶层模板。
- [holder-selection.json](holder-selection.json)：安装 Holder CAB-7983df61b3ae63c96fb4e076fc3d80af / 6070581171229484677，海沫与车尔尼的实际选定事件程序（共12个 template index）。保留原临时调查的脚本/输入指纹；其中历史脚本硬编码的 collectedOn 不作为实际采样时间。12-09 再按来源与对象重读，12 个模板和对象指纹全部一致。未保存无关的 Holder 搜索结果。
- [native-selection.json](native-selection.json)：三次原调查的原生 provenance 与决定结果的局部指令（method index、VA、原块指纹、选区）。DLL `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`，metadata `b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`，metadata v29。原块的 fullyDecoded/bytesSha256 指选取前的解码区间，归档并非完整方法。

## 机制及证据边界

### 驭械多浮游

D 耶拉 S2 根模式 208417094276320835 → Attack -1422477260235174333 → 两个子 Ability -2520501851050635709 / 917755390460464707；分别绑定浮游弹道。两远程弹道 delay -7586214494661659385 / -4107490536281611873 设 0.6 秒和跟随 Ability playback speed，命中组件不要求先等完整周期，根弹道来源失效时停止。Trait 8475613686932147779 / -7822346840377504196 记录初值、增量、倍率与层数上限。至简 S2 根攻击 -7100181449093169718 设 additionalTimes=1、waitAttackEventForAllAttacks=1，额外 Ability 绑定 Funnel_s2 -2408162207599903286；两段各有本体与浮游输出的解释结合 [PRTS 至简](https://prts.wiki/w/至简) 社区旁证；本批未静态核实每段释放分支。

N SetFunnelAtkScale #96831 在 0x181045b10..0x181045c0c 按弹道关联 Ability 取数据，SetNormalAtkScale #96830 续段 0x1810461cf..0x181046277 实现换目标归零及层数、倍率限制；MultiFunnelRemoteAttack.DoCastOnTargets #93700 在 0x180f90152..0x180f90267 先本体、后逐 Ability 活跃状态。MultiFunnelHitBehaviour.Init #89217 续段 0x180e0c128..0x180e0c19f 建计时、OnAttackTimeChanged #89222 续段 0x180e0c409..0x180e0c452 响应攻击周期。

U 跨模式叠层、回收延迟、远程 delay 与首伤的连接、寒冷跟伤害的先后未闭合。项目首击即时、逻辑槽保持身份为建模政策，不是原生逐帧复现。见 [Case18](../../cases/18-projectile-source-and-target-lifecycles.md)。

### 教官的自身阻挡及奥尔佳作用对象

D 两实际 Trait 绑定 `support_warrior_trait` 与 `alga_tr`，出伤计算检查 Buff owner 是否阻挡目标，未设置 ApplyWay 过滤。奥尔佳 Default/S2 的 selector group 743818940356502159 / 1900967512319730319 各含自己阻挡与普通攻击选择器，postFilter=80。Aura -187779647288237425 / 1218851450183754383 绑定 `alga[check_enemy]`，检测来源范围、来源阻挡，范围检测为地空 DEFAULT 且忽略通常禁选。同类范围检查原生依据见 [艾雅法拉既有证据](../eyjafjalla-20261129/README.md)。最高当前 ATK 精英/领袖优先为 [PRTS 奥尔佳](https://prts.wiki/w/奥尔佳) 社区旁证；静态配置仅确认 postFilter=80，未核实其比较分支；同 ATK 平局 U。

D S2 Attack 附件 -6085682937033317745 绑定 `alga_2[try_add]`，ON_AFTER_OUTPUT_DAMAGE 中检查 NORMAL、PHYSICAL 及未取消，产生共享 EXTEND 停顿；`alga_2` ON_BUFF_START 创建按来源独立且有限的 taunt，并移除同源旧嘲讽，不同于结束旧敌停顿。U 附件 start/end event=4/3 的确切节点时机，重复 EXTEND 是否额外延长独立 taunt 均未闭合。I 项目仅续停顿父项，独立嘲讽按自身寿命。见 [Case33](../../cases/33-targeting-and-targetable-pipeline.md)、[Case27](../../cases/27-attack-additions-and-damage-events.md)。

### 乌啾免费跳、缓存周期治疗与迷彩

D Default/S1 实际被动 3277177644709260200 / 3018107800042154920 提供两种资格；普通/S2 弹道 selector 7509065347446423844 / -2770162121418061318 和 hit 1835661483141513508 / 1084759151177976314 连接各自 freeJumpValidator，hit 另连 atkScaleUpValidator。六个 validator 的实际 `_filterBuffSource=0` 和 buff key 均留于配置。N _HitTargets #89036 续段 0x180df3a63..0x180df3ac7 检查上一接收者资格决定下一段是否衰减，0x180df3b73..0x180df3ba9 检查当前段资格增加预算。普通固定名单、去重等见 [已有链式证据](../chain-targeting-20261208/README.md)，不重复。U 付费预算用尽能否选免费末位、重复同角色的资格不闭合；I 项目只自身免费、付费预算用尽即止。见 [Case26](../../cases/26-arcane-circle-chain-silence.md)。

D S2 Heal 6701300086302158962 → projectile_chr_turdus_s2（根 -7306074237671486982，`_onlyAddBuffsToTraceTarget=0`），两 attachment：
- `turdus_s2[continues_heal]`：EXTEND、independentCharacterSource=1、takeSnapshotWhenExtend=0、waitFirstTriggerInterval=1、周期1秒；ON_BUFF_START 采样来源 ATK，ON_BUFF_TRIGGER 以缓存独立治疗宿主，不使用链衰减或资格倍率。
- `turdus_s2[try_camouflage]`：共享 EXTEND、waitFirstTriggerInterval=1、0.1秒轮询，按宿主 CheckBlocked 增删自身派生迷彩；结束清迷彩，不与独立来源治疗合组。
I EXTEND 沿既有生命周期保持首采样和相位；来源离场不重新读取攻击力，来源失效传输见 [Case18](../../cases/18-projectile-source-and-target-lifecycles.md)。U CheckBlocked 特殊入向/出向分派，项目按出向。见 [Case01](../../cases/01-buff-installation-and-parent-scope.md)、[Case29](../../cases/29-hp-and-ep-healing-settlement.md)。

### 初雪动态血线与来源分区

D -8799858121465191643 的 T1 `weak[aura]` 持续接触并轮询血线，增删共组的派生 `weak[inf]`。不是先让高值接触占真正脆弱组，也不在进入时固定血线。S1/S2 的实际 551143001450788047 / 4523421038739206367 则是 DEFAULT 及 independentCharacterSource=1 的属性描述符（S1 攻速加算、S2 DEF/RES FINAL_SCALER）。I 来源按项目 Case01 §9.8 的 Card/Unit Ref 分区。标准虚弱的组与公式见 [已有 weaken 证据](../weaken-20261209/README.md)，不重复。

### 收割者短窗、回复容量及接触敌方死亡

D 海沫 Trait 1001522277699903768、Talent -2601225950135623400 与两个攻击 selector 确认群攻不按阻挡容量裁剪；Holder #5555–5562 八个模板确认 ON_OUTPUT_DAMAGE 安装短时累计及 HP/EP 分离回复模板。0.05 秒累计短窗与 0.12 秒逐次回复不同；出伤阶段已响应，不要求最终扣血，阻挡/闪避可不撤销已触发计数。N SetStackCountViaBlockNum #99687 0x1811030d0..0x181103241 中 0x1811031c9 取组、0x1811031d7 读属性0x54、0x1811031f4 写 SetMaxStackCnt，限制容器层数而非每次回复量或已阻挡数。D 固定 HP/EP 回复忽略普通禁疗、各自队列；满 HP 不阻断 EP。I 项目短窗和回复间隔分别量化2/4 Tick、首笔立即消费。

D S2 Aura 8287586139102145127 / GeneralAbility -5430768075999649512 实际绑定接触标记，选择地空且忽略禁选，Holder `highmo_s_2` ON_DEAD→BUFF_SOURCE 执行按来源当前 MaxHP 比例回复，不要求自己击杀；共享 DEFAULT 先接触竞争。I 候补接管及 removing 依既有组与依赖清理次序，未声称原生死亡帧序。见 [Case29](../../cases/29-hp-and-ep-healing-settlement.md)。

### 驭法铁卫的双事件附伤，车尔尼的定时末击

D AST-X 实际三阶 -5589069887653701903 / -8867854251593953163 / 4132703858495233147 绑定 Holder #7253 `common_damage_on_output_damage` 与 #7254 `common_damage_on_take_damage`。两者都检查技能正在作用；前者 NORMAL、ATTACK_OR_COMBAT 能力族、Ability owner=Buff owner，生成独立 ADDITION/NONE 法伤且禁用来源计算事件；主伤之后抵挡不撤销已派发附伤。后者敌方来源伤害生成 NORMAL/NONE，未筛攻击类型、数学类型或取消。T1 7149800021036968180 绑定 #640 `pianst_t_1`：NORMAL/SPLASH 法伤接收同步 InverseDamage。N 普通有来源且不跳来源事件的反伤路径继承入站 ApplyWay，进入接收的取消请求仍可触发；复用 [既有反伤方法证据](../damage-hook-needs-20261103/native-reception.json) 中 InverseDamage.Execute 的 0x181102d75/0x181102d9e/0x181102e95。I T1 先于叠攻有 [PRTS 车尔尼](https://prts.wiki/w/车尔尼) 社区旁证，静态反伤分支本身未证实该事件排序；U 模组/叠攻先后、拒收细序。 Holder #7253 的 ON_OUTPUT_DAMAGE 还排除已有 `artsprotector_e_002_tr` modifier key；#7253/#7254 两条附伤均写入此 key。不推断全局反伤递归策略。

D 末击：S2 根 -8173364554418556208 → ActiveBuffAbility -5845807107686141232 的 `pianst_s_2_buff_2`（唯一 trigger，等待首间隔，interval 从黑板取18.6秒）。Holder #639 ON_BUFF_TRIGGER 先切 mode3（Empty mode 237484498033387764），再尝试 canUseAbility 检查的 FinalAttack 5212397898491097808。实际 preDelay=0.5、waitForAttackEvent=0、地空 selector 1464632272457822928、范围 x-1 的组件 -3122680790344797488。不是20秒技能结束直接结算，也不是动画释放事件；19.1秒为标称释放。I 按既有行动机制启动锁名单，释放逐目标以当前攻计算；控制使启动失败/前摇取消时可不发，唯一 trigger 不重试，不因此改技能期限。U SPECIFIED 后摇预算、个别控制、具体能力虚分派。见 [Case38](../../cases/38-damage-classification-and-permissions.md) 和 [Case08](../../cases/08-action-eligibility-and-interruption.md)。

### 吉星的事件粒度（配置反例）

D 实际 Talent 3886905455116360956、技能根 -590856616279832664 / -3756736044455680610、S2 Attack 3092502933765889276 对应表模板。 `kichi_t` ON_TARGET_KILLED 按 EnemyId 去重，`kichi_t[atk_scale]` ON_OUTPUT_DAMAGE 为防御后倍率，致死笔不追溯；S1/S2 listener 的 ON_AFTER_ATTACK 在整轮后增加攻击或切换下一轮控制种类，不按每个命中切换。见 [Case28](../../cases/28-damage-hooks-and-event-granularity.md)。

部署类型和赊费无新静态证据重复归档：见 [Case36 的 placement 批次](../placement-20261209/README.md) 与 [Case24](../../cases/24-deployment-cost-and-supply.md)。普通降攻、普通卡牌组及其他已有通用机制不复制。

## 复查

从仓库根目录，设置 `game` 为**同版本**客户端安装目录。读配置的脚本来自已归档 reader；选择器从本批 JSON 读取，不依赖临时缓存。两个读取脚本在本次归档已复跑，与选定结果完全一致；Prefab 复跑入口同时校验原 Bundle/对象、字段、MonoScript PPtr、共享 Bundle 指纹及选定脚本定义。原生只复查关键方法/续段：

```sh
batch=docs/research/evidence/3a-3b-mechanisms-20261209
tools=.agents/skills/arkbattle-native-research/scripts
python3 "$batch/read-prefabs.py" --game "$game" --out /tmp/prefabs-3a-3b.json
python3 "$batch/read-holder.py" --game "$game" --out /tmp/holder-3a-3b.json
uv run --locked "$tools/replay.py" "$batch" --game "$game" --out /tmp/replay-3a-3b
uv run --locked "$tools/native.py" --game "$game" --out /tmp/funnel-methods.json disasm 96831 96830 93700 89217 89222
uv run --locked "$tools/native.py" --game "$game" --out /tmp/funnel-normal-tail.json disasm-at 0x181046137
uv run --locked "$tools/native.py" --game "$game" --out /tmp/funnel-init-tail.json disasm-at 0x180e0c11c
uv run --locked "$tools/native.py" --game "$game" --out /tmp/funnel-update-tail.json disasm-at 0x180e0c3fb
uv run --locked "$tools/native.py" --game "$game" --out /tmp/chain-hit-tail.json disasm-at 0x180df379c
uv run --locked "$tools/native.py" --game "$game" --out /tmp/reaper-cap.json disasm 99687
```

表摘录复查为对应 JSON 的键选择，以下命令查询同一模板与末击 interval（其余模板键见 table-selection.json 的 result）：

```sh
tables=assets/arknights-game-data/zh_CN/gamedata
python3 "$tools/config.py" "$tables/battle/buff_template_data.json" --out /tmp/turdus-heal.json select '/turdus_s2[continues_heal]'
python3 "$tools/config.py" "$tables/battle/buff_template_data.json" --out /tmp/turdus-camouflage.json select '/turdus_s2[try_camouflage]'
python3 "$tools/config.py" "$tables/excel/skill_table.json" --out /tmp/pianst-interval.json select '/skchr_pianst_2/levels/*/blackboard/*' --where /key '"interval"'
```
