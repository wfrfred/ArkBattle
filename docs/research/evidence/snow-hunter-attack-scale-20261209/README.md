# 雪猎：特性倍率与替代攻击退款（2026-12-09）

当前版本固定原表子模块 9a71210244df6a1db918b9637a43418c4727a5fd。静态 native fallback，未执行实机、未确认 XLua 热修。配置投影、方法/地址选择与客户端指纹见本目录 JSON。

## 结论

- S2 的 MultiRangedAttack（PathID 9135489955668255858）实际同物件存在 UpdateAtkScaleFromSourceData（PathID -7517579271908662158）；普通攻击、ReloadAttack 与 S1 也绑定同机制。配置 source=1、key=atk_scale、default=1、overwrite=false，见 [实际配置](configuration.json)。
- UpdateAtkScaleFromSourceData.SetData #98236 0x1810aa377–0x1810aa3db 分派 _SetTrait；#98242 0x1810aa9d1–0x1810aaa7a 取 Character.traitBlackboard 的裸 atk_scale（当前1.2），#98238 组合威力，#98237 在施法开始经 AbstractBasicAttack.ApplyAtkScale（0x180f6dd69–0x180f6dda1）更新实际攻击倍率，而非普通弹匣消耗。#98239 后继段不逐枚累乘。S2 每弹目标倍率仍由 snhunt_2[atk_up] 另行选择。
- 原表另有 snhunt_t[atk_scale] 来源计算模板，读取精确同名 key/default=1。实际绑定 Buff 的黑板为空，固定资料中无同名数值写入；AtkScaleUp.Execute #100351 与 GetFpOrDefault 读取失败返回默认。静态证据支持特性倍率只计一次；不宣称已排除运行时额外键生成。T1 独立程序禁来源计算事件，不复用该倍率。
- S1 ReplacementSkillFixed 配置 recoverSpIfTargetDead=1、cancelIfSearchTargetFailed=0，实际 RangedAttack allowNoTarget=1。ReplacementSkill.OnCastFinish #75258 0x1809ee40e–0x1809ee47e 同时检查配置、TARGET_DEAD=3 与 CheckAtPreCastPhase；#64579 0x180604b91 检查 spellCnt==0。满足后另需非零返还值、有效宿主及当前 replacement 才返 SP。实际锁定对象丢失是否一定进入 TARGET_DEAD（还是重选/空施放）未闭合；不将普通取消或零输出一律退款。

## 复查

[native-selection.json](native-selection.json) 仅汇入定向调查得到的函数与独立连续段，保留原指令、相关调用标注、来源记录名及版本；仅省略数千项共享辅助地址的无关别名展开（保留目标地址和省略数量）。[type-selection.json](type-selection.json) 仅选择相关字段和方法 slot（不是完整类型 dump）。配置按文件、SerializedFile、PathID 复查；bundle 指纹列在各条。原表与缓存提取投影指纹见配置 sources，本轮原始缓存及脚本在用户工作区 .cache/native-research/2d-snhunt-*。

从工作区根、同版本本地客户端重取 native（game 为安装目录）：

```sh
tools=.agents/skills/arkbattle-native-research/scripts
uv run --locked "$tools/native.py" --game "$game" --out /tmp/snow-scale.json disasm 98236 98237 98238 98242 98239 93739 93837 100351 75258 64579
uv run --locked "$tools/native.py" --game "$game" --out /tmp/snow-scale-tail.json disasm-at 0x1810aaa18
uv run --locked "$tools/native.py" --game "$game" --out /tmp/snow-apply-scale.json disasm-at 0x180f6dd10
uv run --locked "$tools/native.py" --game "$game" --out /tmp/snow-get-bb.json disasm-at 0x182379f11
```

缓存提取配置可重跑 .cache/native-research/2d-snhunt-c-config.py；原始 Prefab 投影选择器由同目录 char/shared/types 脚本记录。完整调查和项目未决取舍见本地 2-D 报告与雪猎内容备忘。

## 补核：常驻弹匣装填与非移动条件（2026-12-08 取证，2026-12-09 整理）

保留以上倍率／退款的原文件；以下是同轮调查未归档的选择范围，见 [配置](reload-configuration.json)、[原生方法](reload-native-selection.json)、[连续后继段](reload-native/) 和 [类型／枚举](reload-type-selection.json)。配置保留原缓存指纹，并于整理时重新核对 15 个对象的实际资源字段和 MonoScript 身份。DLL/metadata 指纹与上文一致；原生方法来自历史静态选段，100.0F 常量在整理时按同一客户端指纹复读。配置和客户端静态证据都不是实机观察。

### 常驻库存与独占装填

- 根 AbilitySelectableGroup `-8894001768191729547` 同组配置 Attack、ReloadAttack、Reload 的实际 ability/trigger PPtr，且共享冷却。HunterBulletTrigger 的三个实际资格为 `[0,1]`、`[0,1]`、`[2,1]`，前两种再分 reload flag；#77639 Search 先调 #77640 _CheckValid 再调用普通 SelectorTrigger.Search，#77640 0x180ad34e5–0x180ad3538 区分满弹(0)、非空未满(1)、空(2)。射击敌方地空目标，Reload 实装 SelfSelector。配置支持有弹且有目标射击、空弹或无目标且未满装填；ReloadAttack 是特殊起手的射击而非增弹。单个共享占用域是对上述实际选择组的建模（I），不穷尽原生调度。
- ReloadAnimatedAbility #96916 读取 m_reloadCooldown (+0x218)，#96919 施法开始计算并保存；#96921 后继 0x18104a940、0x18104a9c9、0x18104aa09 直到 0x18104aa70 读取 m_defaultBaseAttackTime (+0x220)，包含可选 trait 装填修正，向 CalculateAttackInterval 传固定攻速 100（常量 VA 0x1871b7e58，读数 100.0F）。并非随当前攻击间隔与攻速后台回复。
- 实际隐藏天赋 `9135183484955091061` 安装 snhunt_tr_init；固定模板 ON_BUFF_START 写入库存 cnt/max_cnt。实际子能力的 BuffToOwnerDuringAbility _startEvent=5、_endEvent=3 对应 ON_SPELL_END、ON_CAST_END（metadata 压缩枚举原字节见类型选段）；#97433 及后继 0x181068423 在 0x181068459 比较 startEvent，于 0x181068562 AddBuffsToIdList。普通攻击／ReloadAttack／S1 均绑定 snhunt_tr_sub，Reload 绑定 snhunt_tr_add；三份精确模板在补核配置中。耗／增弹发生于 spell end，不在起手、弹道命中或后摇最终结束。HUN-X 在空弹时额外加一，snhunt_tr_add 在同次结算最终 clamp 到 max_cnt；原表 trait 初始上限、各模块 extra_add 的实际数值已在历史 [configuration.json](configuration.json) 中。
- S1 HunterBulletTrigger `4704391534482840006` 要求 [0,1]，并绑定同一消耗程序；S2 配套独立攻击路径见历史 [configuration.json](configuration.json)，无此常驻库存门槛和消耗。常驻库存不等于技能 AMMO。装填攻回通知、新敌进入时提前结束装填、起手预算的精确帧内顺序未闭合（U），不由组名或动画推论。机制见 [Case 07](../../cases/07-action-timing-and-animation.md) 与 [Case 09](../../cases/09-skill-mechanisms-and-requirements.md)。

### 非移动是独立状态谓词

[历史配置](configuration.json) 的 snhunt_2[atk_up] 在 ON_BEING_CALCULATE_DAMAGE 用 OR 检查 CheckEnemyIsStayStill(BUFF_OWNER) 或目标职业 TRAP，分别采样两个倍率；不在本次复制模板。#103005 CheckEnemyIsStayStill.Execute 0x181222a2f–0x181222a91 取目标并调用 Entity 虚槽96。#68128 普通 Entity.IsStayStill 默认 false。#78770 Enemy.IsStayStill 后继 0x180ae8e2b–0x180ae904b 排除 MOVE 且非 hanging、Blink、Unbalanced、出生 status=6 以及 Reborn（虚槽157；元数据 #78598）。失衡既可不满足自主移动，也可不满足非移动。不是测量坐标变化、速度零或自主移动的布尔反值。项目普通敌的适配策略与出生、重生、闪现尚未覆盖的边界见 [Case 15](../../cases/15-locomotion-native-semantics.md)。

### 补核的复查入口

从仓库根目录执行（`game` 为同版本安装目录）。配置脚本复用归档解码器，按包指纹、CAB/PathID、实际字段和表路径比较，不依赖历史缓存。上述原配置文件未改写；补核文件只选择与库存/装填/状态相关的内容。各连续后继段记录原 VA、字节、指令及相关调用，未把 funclet 开头当作完整方法，也未保存整套动画状态机。

```sh
d=docs/research/evidence
b="$d/snow-hunter-attack-scale-20261209"
python "$d/arrival-fields-20261208/replay_configuration.py" --game "$game" "$b/reload-configuration.json"
tools=.agents/skills/arkbattle-native-research/scripts
uv run --locked "$tools/native.py" --game "$game" --out /tmp/hunter-methods.json disasm 77639 77640 96916 96919 96921 97433 103005 68128 78770
for addr in 0x18104a940 0x18104a9c9 0x18104aa09 0x181068423 0x180ae8e2b; do
  uv run --locked "$tools/native.py" --game "$game" --out "/tmp/hunter-$addr.json" disasm-at "$addr"
done
uv run --locked "$tools/native.py" --game "$game" --out /tmp/hunter-as.json read 0x1871b7e58 --format '<f'
uv run --locked "$tools/native.py" --game "$game" --out /tmp/hunter-enemy.json type Torappu.Battle.Enemy
uv run --locked "$tools/native.py" --game "$game" --out /tmp/hunter-entity.json type Torappu.Battle.Entity
```

统一 [archive.json](archive.json) 另登记方法、后继地址、类型、常量和 Bundle 的复查选择器；例如 `uv run --locked "$tools/replay.py" "$b" --game "$game" --out /tmp/hunter-replay --method 77640` 可先核指纹再选取单方法。
