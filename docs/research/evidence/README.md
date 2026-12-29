# 调查证据归档

本目录按取证批次保存材料；机制结论集中在[案例](../cases/00-INDEX.md)。2026-10-31 按 native research skill 整理目录、来源登记和复现入口，未将历史摘录改写成本次客户端调查，也未补造原工具版本、命令或缺失的指纹。

## 文件与输出格式

每个批次提供 `README.md` 和 `archive.json`：

- `README.md`：研究问题、适用范围、来源定位、文件用途、复现命令、限制和案例链接。
- `archive.json.provenance`：原取证日期及其依据、历史输入指纹与原记录位置、本次整理日期和整理工具身份。缺失日期或指纹保留为空；目录日期与原记录日期明确区分。
- `archive.json.result.artifacts`：保留材料的路径、用途类别、大小和 SHA-256。
- `archive.json.result.replay`：从原记录提取的方法、原生地址、类型、常量及资源选择器；它描述新工具能重新读取的部分，不是恢复出来的原始提取命令。

历史 JSON 保留原字段，汇编、原始字节及报告保留原内容。以前散落在本目录根部的 11 份 JSON 迁入对应日期批次的 `records.json`。一次性提取脚本归入所属批次的 `legacy/`，作为历史源码保存；共享取证入口由 skill 维护。

新提取输出与 skill 一致，使用 `provenance`／`result`，包含本次真实输入、工具和解析范围。原始摘录不是本次生成数据，不能仅为字段统一而给它们附上今日客户端或工具身份。

## 复查与更新

从仓库根目录执行，准备原记录对应的客户端、`uv` 及 native research skill：

```sh
skill=.agents/skills/arkbattle-native-research
export UV_CACHE_DIR="$PWD/.cache/uv"
uv run --locked "$skill/scripts/replay.py" docs/research/evidence/air-blocking-radius-20261029 --out .cache/native-research/air-blocking-radius
# 只复查已登记的某个方法时，可添加 --method <metadata index>。
```

入口先核对历史 DLL／metadata 指纹，再使用登记的身份和地址提取；资源包独立核对指纹。指纹不匹配时拒绝套用旧索引，缺失的输入、无法定位的身份和不可复查项会明确报告。输出写入 `--out`，不覆盖历史材料；遇到未完成选择器时返回非零退出码，并在已生成的 `replay.json.result.unavailable` 中列出原因。输入版本不匹配等入口错误在提取前终止。

方法正文仍按工具声明的原生代码区间读取。若 `targetOutsideRange` 指向区间外分支，按 skill 的 `disasm-at` 入口继续展开；`fullyDecoded=true` 只表示当前区间完成解码。重新提取方法或对象索引不等同于重建专用资源解码、第三方镜像扫描、旧 Unicorn stub 或运行时 XLua。

维护材料清单与选择器时运行：

```sh
uv run "$skill/scripts/archive.py" docs/research/evidence
```

整理器只从已有原记录和其中明确引用的来源登记输入身份，不读取今日客户端替代历史来源。它更新 `archive.json`，不改写原始材料；专用结论和证据限制仍由批次 README 与案例维护。

## 批次导航

| 批次 | 调查主题 |
| --- | --- |
| [operator-memo-bindings-20261208](operator-memo-bindings-20261208/README.md) | 内容备忘精简时迁移的历史干员配置定位；非新取证 |
| [effect-recharge-and-contact-20261206](effect-recharge-and-contact-20261206/README.md) | Buff 周期停用／续接、泥岩满层充能与盾层资格、造型仪光环接触和受方效果独立性 |
| [skill-silence-activation-20261129](skill-silence-activation-20261129/README.md) | 干员普通技能发动、异常强启与沉默的独立资格 |
| [deployable-motion-20261127](deployable-motion-20261127/README.md) | Card 部署体、连续自主运动与推拉失衡的配置及原生证据 |
| [nearl-deployment-combo-20261122](nearl-deployment-combo-20261122/README.md) | 耀骑士临光与耀阳的牌组接力状态、出牌过滤与出生采样 |
| [stronghold-opening-deploy-20261122](stronghold-opening-deploy-20261122/README.md) | 卫戍开场与战中补位的原生实参、接力判定的证据边界 |
| [stronghold-opening-nearl-slot-20261122](stronghold-opening-nearl-slot-20261122/README.md) | 逐夜烁光的免占位卡牌修正与开战实际部署计数 |
| [stronghold-opening-summoner-slots-20261122](stronghold-opening-summoner-slots-20261122/README.md) | 召唤师 X／Y 模、首个召唤物免位及当前配置范围 |
| [stronghold-opening-tile-20261122](stronghold-opening-tile-20261122/README.md) | 教官高台追加资格与卫戍实际开场的地块校验 |
| [stronghold-opening-born-dispatch-20261122](stronghold-opening-born-dispatch-20261122/README.md) | 开场免费落地的出生派发和效果自身的程序资格检查 |
| [stronghold-opening-operator-effects-20261122](stronghold-opening-operator-effects-20261122/README.md) | 本期宴和砾的落地、出生技能及斥罪的初始屏障 |
| [stronghold-opening-summon-effects-20261122](stronghold-opening-summon-effects-20261122/README.md) | 本期罗比菈塔造型仪的开场生成、出生和护盾光环 |
| [stronghold-opening-wiki-20261122](stronghold-opening-wiki-20261122/README.md) | 卫戍开场临光规则从 2024 首期到规程序列Ⅰ的 PRTS 修订历史 |
| [stronghold-opening-hotfix-20261122](stronghold-opening-hotfix-20261122/README.md) | 本期缓存版本和所登记的开场流程热更新 |
| [stronghold-opening-current-content-20261122](stronghold-opening-current-content-20261122/README.md) | 规程序列Ⅰ临光与砾的配置及卡西米尔盟约实际模板 |
| [stronghold-combo-registration-20261122](stronghold-combo-registration-20261122/README.md) | 牌组构造时同步注册临光接力与逐一开场部署的顺序 |
| [deployment-order-consumers-20261122](deployment-order-consumers-20261122/README.md) | 罗德之门的结算身份、菲亚梅塔的在场排序与界园通宝的增益转移 |
| [deployment-target-order-20261122](deployment-target-order-20261122/README.md) | 思衡托 S3 的当前在场候选、Card 资格与角色创建时间排序 |
| [special-redeploy-failure-20261122](special-redeploy-failure-20261122/README.md) | 特殊移动的落点检查、返回失败、待投放与技能接续 |
| [card-rules-20261122](card-rules-20261122/README.md) | 涨费与减费叠加、两种再部署计时量、临时库存与关系后的阻挡增容 |
| [card-cost-dynamics-20261124](card-cost-dynamics-20261124/README.md) | 费用基数交换、涨费参数写入时点及梓兰抑制累加 |
| [route-crash-20261122](route-crash-20261122/README.md) | 5-2 跨格路点的原生构场输入、两种冲撞的自主运动条件 |
| [signed-hp-adjustment-20261122](signed-hp-adjustment-20261122/README.md) | 跳过普通伤疗通知的生命调整、归零保护和淬羽赫默屏障 |
| [scheduler-recycle-config-20261122](scheduler-recycle-config-20261122/README.md) | 安装版最终回收等待的配置来源、普通末敌和关卡完成消费者 |
| [settlement-valid-counts-20261128](settlement-valid-counts-20261128/README.md) | 独立有效击杀／遗漏统计、图鉴非默认配置、UI 与结束数据消费者 |
| [scheduler-total-20261128](scheduler-total-20261128/README.md) | 普通计划总数的初始化、独立增量入口与动态 Phase 计数参数 |
| [redeploy-state-and-repeater-20261122](redeploy-state-and-repeater-20261122/README.md) | 特殊移动的 HP／SP 接续、中继器容量变化与卫戍自动部署重试 |
| [resource-observers-20261122](resource-observers-20261122/README.md) | 实际爆发前置、成功抵挡观察者、锁血权限、取消原因与技力配置 |
| [health-equalization-20261122](health-equalization-20261122/README.md) | 魔王 S3 的范围生命重新分配、实际技能组件与独立 HP 差值提交 |
| [wdslm-hp-sync-20261122](wdslm-hp-sync-20261122/README.md) | 主线 12-20 的变形者集群、碎片注册以及受伤后同步生命比例 |
| [sui-hp-sync-20261122](sui-hp-sync-20261122/README.md) | 「岁」的四部位受伤计量及跳过普通通知的生命比例同步 |
| [spatial-content-20261122](spatial-content-20261122/README.md) | GiantTrap 的配置范围、假想敌：械的召唤与头插路线、热更新 Enemy 阻挡掩码 |
| [cage-block-position-20261122](cage-block-position-20261122/README.md) | 迷狂牢笼的特殊阻挡站位、阈值和取随机半径分支 |
| [deployment-exit-limits-20261122](deployment-exit-limits-20261122/README.md) | 普通撤退／死亡的回收入口、全局部署额度和同卡在场名额分别释放的位置，以及资格查询 |
| [managed-summons-20261122](managed-summons-20261122/README.md) | 寻路者甜品商与变形者集群的真实召唤绑定，以及本波、最终等待的不同登记 |
| [repeater-recovery-20261122](repeater-recovery-20261122/README.md) | 中继器普通归队的库存更新、Card 回收与连续恢复时钟 |
| [redeploy-cost-cap-20261122](redeploy-cost-cap-20261122/README.md) | 凛御银灰 X3 的天赋与卡牌效果绑定、涨费倍率上限汇总和分段取整 |
| [stronghold-yan-summon-20261122](stronghold-yan-summon-20261122/README.md) | 卫戍盟约的炎佑召唤触发、Holder 节点、路线模板和调度等待标志 |
| [cjstel-route-selection-20261122](cjstel-route-selection-20261122/README.md) | 思旧吸收后所用路线分支的实际关卡数、条目和参数引用 |
| [talent-schedule-callers-20261122](talent-schedule-callers-20261122/README.md) | 次生预案的天赋重绑调用和 Scheduler 最终等待配置的实读位置 |
| [route-content-necessity-20261122](route-content-necessity-20261122/README.md) | 固定关卡路线配置、出怪引用、跨格 MOVE 的目标归格对照 |
| [forced-motion-20261118](forced-motion-20261118/README.md) | 阿消推击、暗索持续施力、力度表和失衡退出；三个实际场景的碰撞体、地穴与物理提交顺序 |
| [resource-mechanisms-20261114](resource-mechanisms-20261114/README.md) | HP／ES／负生命、生命干预与复活、Modifier分类／权限、HP／EP回复、五型爆发／恢复修改、死亡归属及属性范围的完整调用链与实际Content绑定 |
| [facing-conditions-20261114](facing-conditions-20261114/README.md) | 统一转向资格、出生／移动／攻击／受力／重现／待机入口、实际符号发布、动画后端差别及火龙普通关卡部位机制绑定 |
| [yuanzai-facing-check-20261114](yuanzai-facing-check-20261114/README.md) | 圆仔0.3秒采样、朝向锁定与倒走说明；通用原生候选节点，尚未绑定实际Prefab |
| [hp-loss-hook-interactions-20261113](hp-loss-hook-interactions-20261113/README.md) | 统一损伤管线的实际内容对照：华法琳／乌尔比安／雷蛇、睚与脆弱、法术流失与庇护、活性源石 HIT 资格及来源计算反例排查 |
| [facing-semantics-20261113](facing-semantics-20261113/README.md) | 移动／攻击／受力的面向写入、身体四向与左右符号的区别、持久符号和部位伤害消费者；具体 Prefab 绑定另列证据限度 |
| [hp-loss-settlement-20261113](hp-loss-settlement-20261113/README.md) | 物理／法术／真实流失的关卡与 Prefab 绑定、DEF／RES 计算、skip 剩余回调、HP 保护及直接 setter 区别 |
| [prts-mechanism-audit-20261113](prts-mechanism-audit-20261113/README.md) | PRTS 机制目录的分类覆盖、真实公共操作遗漏与已有缺口细化；分别登记社区版本、既有原生依据和待核实项 |
| [unit-classification-20261114](unit-classification-20261114/README.md) | 单位实现类／类型掩码、阵营、职业、FilterTag／GroupTag、敌人级别及攻击方式；构造与消费者、实际内容绑定和未闭合修改路径 |
| [attack-way-20261118](attack-way-20261118/README.md) | 普通 Unit 的攻击方式汇总、贝娜形态切换、Enemy 资料对照及守林人 Y 模组实际绑定 |
| [hp-regeneration-20261113](hp-regeneration-20261113/README.md) | 自然 HP 回复的两项属性、正速率门控、精确单点计时、速率变更、普通 setter 与满值通知；宿主士兵关卡正例及负值检索范围 |
| [independent-group-impact-20261112](independent-group-impact-20261112/README.md) | 来源分组简化的实际影响：完整独立描述与敌人配置扫描、浊蒂海嗣来源转发、帕拉斯根绑定、妮芙父来源及清理 |
| [predefined-source-20261112](predefined-source-20261112/README.md) | 普通无 Card 预放置干员的配置、独立卡牌注入与直接 Character 创建链，以及角色数据身份的写入 |
| [device-source-20261111](device-source-20261111/README.md) | Trap／Token／Character 继承关系、TokenCard 部署的 cardUid 写入，以及装置参与 Character 独立来源分组的依据 |
| [same-character-source-20261111](same-character-source-20261111/README.md) | 卫戍同名棋子的独立 instId、共享 Squad 配置与逐实例 cardUid 转换；区分来源身份与 Effect 分组政策 |
| [card-source-identity-20261111](card-source-identity-20261111/README.md) | BattleCharacterData.uniqueId 的生成、Card 转读与 Character.cardUid 写入；普通退场回原卡和重部署的身份保留 |
| [buff-group-expiry-20261111](buff-group-expiry-20261111/README.md) | 覆盖组基础／独立来源键、组登记与清理；STACK 到期减层、完整结束与回收；真实非默认配置 |
| [enemy-skill-semantics-20261110](enemy-skill-semantics-20261110/README.md) | EnemySkill 独立触发计时、Ability 执行、宿主共享 SP；霜星、圣堂射手与炎佑的模式及资源绑定 |
| [unit-audit-20261110](unit-audit-20261110/README.md) | 必要语义补核：Buff／属性、控制与地形、坐标数值、Schedule 配置及干员选型；区分已证规则与实现差异 |
| [leithanien-summons-20261109](leithanien-summons-20261109/README.md) | 规程莱塔尼亚召唤物的热更新绑定、阻挡与追踪停走；最终 EnemyData 数值缺口 |
| [client-excerpts-20261007](client-excerpts-20261007/README.md) | 初始客户端、Buff 模板与调用摘录；属于较早客户端指纹 |
| [blocking-lifecycle-20261010](blocking-lifecycle-20261010/README.md) | 阻挡维护、退场与旧项目实验 |
| [skill-lifecycle-20261013](skill-lifecycle-20261013/README.md) | 技能启动、支付、持续与结束 |
| [talent-lifecycle-20261013](talent-lifecycle-20261013/README.md) | 天赋初始化、入场及关联实例 |
| [action-timing-20261014](action-timing-20261014/README.md) | 行动进度、动画与阶段时序 |
| [action-eligibility-and-interruption-20261014](action-eligibility-and-interruption-20261014/README.md) | 行动资格、中断与泥岩配置 |
| [skill-mechanisms-20261015](skill-mechanisms-20261015/README.md) | 技能机制与原生调用复核 |
| [sp-calculation-20261015](sp-calculation-20261015/README.md) | SP 自然回复、计时器和阻回 |
| [weak-damage-20261016](weak-damage-20261016/README.md) | 脆弱、伤害倍率及暴击 |
| [damage-apply-20261017](damage-apply-20261017/README.md) | HP 写入、通知与死亡判断 |
| [hp-application-combinations-20261017](hp-application-combinations-20261017/README.md) | HP 变更组合及相关模板 |
| [navigation-native-20261018](navigation-native-20261018/README.md) | 寻路、射线与平滑算法 |
| [route-movement-20261018](route-movement-20261018/README.md) | 路线、Cursor 与运动推进 |
| [route-fields-20261019](route-fields-20261019/README.md) | RouteDefinition 字段消费与关卡数据 |
| [locomotion-native-20261019](locomotion-native-20261019/README.md) | 运动、空间约束、状态与物理交互 |
| [projectile-boundaries-20261021](projectile-boundaries-20261021/README.md) | 弹道运动、命中与候选边界 |
| [projectile-stop-20261021](projectile-stop-20261021/README.md) | 弹道停止、消除与终结顺序 |
| [projectile-lifecycle-20261021](projectile-lifecycle-20261021/README.md) | 弹道来源、目标与生命周期关系 |
| [effect-immunity-20261021](effect-immunity-20261021/README.md) | Effect 选择、施加与异常免疫 |
| [blocking-native-20261023](blocking-native-20261023/README.md) | 阻挡资格、半径、取得与保持 |
| [blocking-timing-native-20261023](blocking-timing-native-20261023/README.md) | 阻挡调度、立即搜索与 Tick 顺序 |
| [norport-civilian-20261029](norport-civilian-20261029/README.md) | 诺伯特平民的阵营、禁选与阻挡 |
| [tippi-air-blocking-20261029](tippi-air-blocking-20261029/README.md) | 蒂比、起降与空中阻挡 |
| [air-blocking-radius-20261029](air-blocking-radius-20261029/README.md) | 默认半径、属性倍率和特殊覆盖 |
| [skill-modifier-20261029](skill-modifier-20261029/README.md) | Skill 修正协议及内容扫描 |
| [skill-parameter-formulas-20261029](skill-parameter-formulas-20261029/README.md) | SP、Ammo 和时长的原生公式 |
| [numeric-parameters](numeric-parameters/README.md) | 属性数值与限幅；原取证日期和输入指纹未记录 |
| [block-positioning-20261031](block-positioning-20261031/README.md) | 阻挡站位曲线、解除、位置覆盖及插值与自主移动调度 |
| [blocker-roles-20261031](blocker-roles-20261031/README.md) | Blocker／Blockable 角色、阵营与 Enemy 初始阻挡掩码扫描 |
| [deployment-native-20261031](deployment-native-20261031/README.md) | 部署费用 getter、两次取整与 MAX_COST_CEIL 字段绑定；供给与特殊部署资料见案例 24 |
| [card-ordering-20261031](card-ordering-20261031/README.md) | Card 排序入口、调用实参与 Aura 边界；凛御银灰实际比较器安装／撤销及多来源竞争尚未闭合 |
| [card-sort-retention-20261123](card-sort-retention-20261123/README.md) | 凛御银灰单次重排的实际装配、Deck 顺序写入与按费用重排的撤销 |
| [deployment-entry-20261101](deployment-entry-20261101/README.md) | 卡牌 Buff 转入角色、属性启用、基础 SP／HP 与出生事件；松桐、凛御银灰的具体模板和时点区别 |
| [deployment-recovery-20261101](deployment-recovery-20261101/README.md) | 新客户端的队列库存恢复预算、负 DP 半速自然回复及费用短链复核 |
| [dp-cap-20261122](dp-cap-20261122/README.md) | 诺伯特平民的游戏图鉴与真实出生配置、关卡账户上限与价格截断的独立配置及普通客户端写入 |
| [deployment-direction-20261101](deployment-direction-20261101/README.md) | 有／无朝向设置的部署实例、岁相巨型范围与未绑定具体资源的 EnemyGiantBoss 类证据 |
| [deployment-move-20261102](deployment-move-20261102/README.md) | 特殊移动的独立结束原因；与旧版结束后重新创建调用链分别标明版本边界 |
| [card-policy-distribution-20261102](card-policy-distribution-20261102/README.md) | 原生 CardPolicy、份数消耗、回收与费用惩罚的配置分布和执行分支 |
| [elemental-timing-20261102](elemental-timing-20261102/README.md) | 元素爆发同步触发、首次恢复机会、按 deltaTime 推进及宿主更新顺序 |
| [arcane-chain-silence-20261102](arcane-chain-silence-20261102/README.md) | 奥术法阵伤害事件绑定、惊蛰逐目标弹跳、MODIFIER_TARGET 解析及 5 秒沉默配置 |
| [attack-addon-order-20261102](attack-addon-order-20261102/README.md) | 妮芙 S1 的前置附加 Buff、来源伤害后 EP、短延迟天赋监听与当前 HP／Projectile 原生调用链 |
| [nymph-action-settlement-20261103](nymph-action-settlement-20261103/README.md) | 妮芙 S1 从选取目标到弹道抵达、主伤害采样与接收、后置 EP，以及归零／击杀／回收的实际时点 |
| [damage-hook-needs-20261103](damage-hook-needs-20261103/README.md) | 伤害 Hook 的真实玩法依据、9 个新增接收／免死节点、六个已有模板和 PRTS 资料登记 |
| [ep-modifier-events-20261103](ep-modifier-events-20261103/README.md) | EP 的通用 Modifier 与专属接收／后置事件；浮空信件同时观察 HP／EP 前置时点的实际资源绑定 |
| [healing-settlement-20261103](healing-settlement-20261103/README.md) | HP／EP 治疗的计算、共用 Modifier、专属接收／后置、逐型恢复与医师／行医的真实命中组合 |
| [damage-output-order-20261103](damage-output-order-20261103/README.md) | 目标前置与来源输出的有限反例查找；羽毛笔／禁闭所真实选取资格、事件位置与候选排除 |
| [schedule-level-structure-20261106](schedule-level-structure-20261106/README.md) | 两份关卡的主线、Fragment 与命名 Branch 配置 |
| [scheduler-native-20261107](scheduler-native-20261107/README.md) | 分支启动、Phase 随机、隐藏组、出生及调度账本 |
| [scheduler-action-fields-20261107](scheduler-action-fields-20261107/README.md) | ActionData 24 字段及 39 份配置；分支出生选项、预处理与卫戍模板替换，未闭合项见案例 30 |
| [scheduler-general-20261107](scheduler-general-20261107/README.md) | 通用字段的构造至回收／结束链、主 Wave／Branch／外部入口差异、运行时载荷与 82 份跨玩法字段样本 |
| [route-creation-20261107](route-creation-20261107/README.md) | 已有／运行时路线的出生入口、实例偏移、初始化时首次进入路点及 Wave／Fragment 快照绑定 |
| [checkpoint-semantics-20261107](checkpoint-semantics-20261107/README.md) | MOVE 目标采样与到达半径、有限配置正例，以及首即时指令相对身份／位置／Born／场上登记的顺序 |
| [checkpoint-nondefault-20261107](checkpoint-nondefault-20261107/README.md) | 两次固定修订完整关卡字段检查；马特奥运行时随机 MOVE 的技能／Prefab／模板启用链；非零半径的检索边界 |
| [route-operations-20261107](route-operations-20261107/README.md) | Route／Enemy／Cursor 全集与槽写入审查、创建后操作调用者、内容正例及主／临时执行状态保留 |
| [insert-patrol-20261107](insert-patrol-20261107/README.md) | Insert 目标策略与完整关卡巡逻交叉；区分算法反例、模板候选和实际配置交集 |
| [targeting-pipeline-20261109](targeting-pipeline-20261109/README.md) | 通用目标选择的配置、资格来源、排序、触发缓存、绑定／复核与最终作用；复用既有案例并补真实非默认样本 |
| [counsellor-deck-20261211](counsellor-deck-20261211/README.md) | 策士当前手牌资格、CSR-X、实际换费基数与风雪之眼配置 |
| [counsellor-audit-20261211](counsellor-audit-20261211/README.md) | 重叠投放返回空 Unit、余额门槛、Card.Draw 冷却与附加清理 |
| [tactician-support-and-copy-20261211](tactician-support-and-copy-20261211/README.md) | 战术家援军、流形实际场下复制、侵蚀 EP、召唤物绑定 |
| [arts-fighter-20261211](arts-fighter-20261211/README.md) | 维娜、薇薇安娜、史尔特尔真实技能与模组、生命及伤害路径 |
| [dreadnought-block-and-sword-20261211](dreadnought-block-and-sword-20261211/README.md) | 无畏者阻挡倍率、免死恢复、耀阳借攻、临光退场倍率 |
| [fighter-20261211](fighter-20261211/README.md) | 半血门槛、山技能与贝洛内跨实例接续、牵绊及平台 |
| [crusher-20261211](crusher-20261211/README.md) | 重剑手受疗、自损、捕网及跨实例技能恢复 |
| [earthshaker-20261211](earthshaker-20261211/README.md) | 撼地者溅射与高台输出、强启及模组目标计数 |
| [liberator-20261211](liberator-20261211/README.md) | 解放者蓄势、实际反伤接收与出手上下文 |
| [lord-20261211](lord-20261211/README.md) | 领主附伤、反击、毒的家族、范围计数 |
| [instructor-20261211](instructor-20261211/README.md) | 教官多段、帕拉斯回复与前格祝福 |
| [soloblade-20261211](soloblade-20261211/README.md) | 武者输出回血、免死恢复与血线条件 |
| [reaper-20261211](reaper-20261211/README.md) | 收割者心烛绑定、固定转伤和生命偷取 |
| [effect-trigger-20261211](effect-trigger-20261211/README.md) | 普通 Buff 的首次等待、触发次数与到期顺序 |
| [b3-primal-guard-20261211](b3-primal-guard-20261211/README.md) | 放逐及传送资格、无源敌弹发射者、原位庇护 |
| [b3-swordmaster-20261211](b3-swordmaster-20261211/README.md) | 双击与浮空、穿透、零倍率牵引输出 |
| [b3-sentry-protector-20261211](b3-sentry-protector-20261211/README.md) | 空间延伸、超额屏障与同步反击、手牌冲锋 |
| [b3-guardian-20261211](b3-guardian-20261211/README.md) | 治疗阈值、地块播种与原位回传契约 |
| [b3-juggernaut-20261211](b3-juggernaut-20261211/README.md) | 反伤上下文、反杀补盾、小睡免疫、死亡爆炸 |
| [b3-duelist-20261211](b3-duelist-20261211/README.md) | 空挡自然回复与加算贡献、被挡眩晕、攻击形态 |
| [b3-primal-protector-20261211](b3-primal-protector-20261211/README.md) | 跨墙法伤、消弹、传送资格和灼燃 |
| [b4-deadeye-20261211](b4-deadeye-20261211/README.md) | 距离、弹药、回技资格与子弹命中状态 |
| [b4-chain-medic-20261211](b4-chain-medic-20261211/README.md) | 预算/衰减分离、特殊移动的技能接续 |
| [b4-flinger-20261211](b4-flinger-20261211/README.md) | 首弹与余震、目标资格、召唤装置清理 |
| [b4-heavyshooter-20261211](b4-heavyshooter-20261211/README.md) | 主体/召唤物行动、独立伤害、正前闪避豁免 |
| [b4-medic-20261211](b4-medic-20261211/README.md) | 治疗前血线、逐笔额外治疗、死亡回技和流失 |
| [b4-artilleryman-20261211](b4-artilleryman-20261211/README.md) | 实际发射者、来源/命中快照、眩晕增伤与回技 |
| [b4-marksman-20261211](b4-marksman-20261211/README.md) | 动态弹射、逐段伤害、当前命中与释放回技 |
| [b4-multi-target-medic-20261211](b4-multi-target-medic-20261211/README.md) | 伤害类型筛选的额度屏障、供牌与留场 |
| [b4-wandering-medic-20261211](b4-wandering-medic-20261211/README.md) | 共享 EP 屏障、五段重选、双轴资格 |
| [b4-therapist-20261211](b4-therapist-20261211/README.md) | 可抵抗开始通知、远距资格、弹药净化 |
| [b5-primal-caster-20261211](b5-primal-caster-20261211/README.md) | 元素伤害基数、加层溢出、实际麻痹触发 |
| [b5-core-caster-20261211](b5-core-caster-20261211/README.md) | 到期撤回、风旋倍率、元素附伤及模式资格 |
| [b5-splash-caster-20261211](b5-splash-caster-20261211/README.md) | 定点溅射、原位刷新与模式替换 |
| [b5-mystic-caster-20261211](b5-mystic-caster-20261211/README.md) | 储能档位、聚合原子耗弹与双计数 |
| [b5-chain-caster-20261211](b5-chain-caster-20261211/README.md) | 多段脉冲、强停、锁目标与弹速 |
| [b5-mech-accord-caster-20261211](b5-mech-accord-caster-20261211/README.md) | 多槽轮次、倍率推进与附着/盘旋 |
| [b5-phalanx-20261211](b5-phalanx-20261211/README.md) | 非攻击模式、充能技能、积雪层与蓝门独立 Token |
| [b6-decel-binder-20261211](b6-decel-binder-20261211/README.md) | 回访名单、状态开始、双公式防抗前威力 |
| [b6-abjurer-20261211](b6-abjurer-20261211/README.md) | 庇护竞争、同笔屏障、接收治疗与破泡 |
| [b6-bard-20261211](b6-bard-20261211/README.md) | 竞争比例与实际采样、双源范围/自然回复 |
| [b6-artificer-20261211](b6-artificer-20261211/README.md) | 孤立身份、库存、受击回技与借攻来源 |
| [b6-hexer-20261211](b6-hexer-20261211/README.md) | 各标准冻结组件身份及 S3 精确清洗 |
| [b6-ritualist-20261211](b6-ritualist-20261211/README.md) | 释放前 EP 观察和最终门禁、捕获关系 |
| [b6-skirmisher-20261211](b6-skirmisher-20261211/README.md) | 弱触发资格、同笔盾、真实功率/快照 |
| [b7-dollkeeper-20261211](b7-dollkeeper-20261211/README.md) | 预采样生命比例、逐笔附伤、形态后继 |
| [b7-merchant-20261211](b7-merchant-20261211/README.md) | 异常开始阶段反制、扣费及实际标记和推击 |
| [b7-hookmaster-20261211](b7-hookmaster-20261211/README.md) | 无来源公式与实际源输出分离、牵引和控制 |
| [b7-pusher-20261211](b7-pusher-20261211/README.md) | 标准 rupture、真实距离伤及调炮范围 |
| [b7-alchemist-20261211](b7-alchemist-20261211/README.md) | 动态药剂区域、实际凸包交查询和层/快照 |
| [b7-ambusher-20261211](b7-ambusher-20261211/README.md) | 释放前锁附伤目标、缓存条件与事后自损 |
| [projectile-source-20261212](projectile-source-20261212/README.md) | W 的 D12 直接致死、盾反伤继承的弹道与塔露拉 S2 回退目标 |
| [palsy-release-20261212](palsy-release-20261212/README.md) | 麻痹拒绝释放、两秒触发与震颤退出 |
| [buff-slowdown-20261212](buff-slowdown-20261212/README.md) | 迟钝资格、普通 Buff 周期、抵抗与中途变速 |
| [deck-selection-20261213](deck-selection-20261213/README.md) | 三个选卡条件、原生单卡执行、符文排除及外部隐藏 |
| [card-attributes-20261213](card-attributes-20261213/README.md) | Card 场下快照、后置增益与普通天赋挂载 |
| [card-deployment-20261213](card-deployment-20261213/README.md) | 手动投放字段与方向、流形窗口的格内条件、风雪之眼的重叠回调与回收 |
| [stronghold-samples-20261214](stronghold-samples-20261214/README.md) | 历史关卡名单、波次、阵容替换与命中圆样本 |
| [unit-hud-20261220](unit-hud-20261220/README.md) | 单位 HUD 的跟随、网格、颜色、技能提示、EP、敌方血条和弹药显示 |
| [stronghold-board-20261226](stronghold-board-20261226/README.md) | 规程的整备操作、召唤物预摆、倒地与回补、手牌替补、领袖战叠层和联防接续 |
| [stronghold-pool-and-scaling-20261227](stronghold-pool-and-scaling-20261227/README.md) | 牌库容量、装备合成、刷新观察与终极模拟回合倍率 |
| [stronghold-mechanisms-20261229](stronghold-mechanisms-20261229/README.md) | 规程全量目录、整备操作、刷新、投资人、盟约、棋子配置与占位实验 |
