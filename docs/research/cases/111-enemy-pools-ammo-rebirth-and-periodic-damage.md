# 主题敌池 A · 夺弹、次数生命、周期伤害和实际地形（E3）

2026-12-11。`act3autochess V3_1_1` 33家族/53 ID，另7实际器伥伴生不计题定。固定镜像 `9a71210244df6a1db918b9637a43418c4727a5fd`、当前 manifest/bundle/Holder 及定向静态路径。[A 妖怪至底海滑动者](../evidence/enemy-e3-a-20261211/README.md)、[B 潜水员至逐腐兽](../evidence/enemy-e3-b-20261211/README.md)、[C 枯朽战车至掠海漂移体](../evidence/enemy-e3-c-20261211/README.md)。本批区分实际活动动态生成、词条附加、随队与静态关卡/节点、共享模板覆盖；多个 mode 的 inactiveEnemyKey 不代表全部生成入口必然启用/禁用；额外运行时过滤未实测。原表级别仅在明确 DBRef 时确定。

## 1. 夺弹不等于静默扣弹（#17 反例）

`enemy_10084_hlegle` 萨科塔之眼实际 Holder1911 `AmmoSkillCountModifier` `_consumeEventCount=true`、`_triggerConsumeEvent=false`。不能由第二个布尔推断真正扣弹不发布事件：当前 #102101 0x1811dc75e 传 true 给 ConsumeEventCount；false 只在 0x1811dc777 DiscardRemainingCount 分支读取，而本动作 `_discardRemainingCount=false`。#75096 取当前 counter；#97533 0x18106384f 写 m_eventCount，true 且正增量调用 OnEventCountConsumed，再同步持久黑板/耗尽。普通活动弹药的正额扣量及报告现 `packages/battle/src/core/unit/capability/skill/ammo.ts` 的 `consume(1)`/`check` 足够；不能把此样本加入 #17 的名义/实扣差异。选定的方法/常量及实际模板见 A 证据。

区分例：固定扣1的一笔需要实际后续报告，不能因配置上的 false 静默；丢弃全部未耗弹是不同入口。原生 RemainingCount getter 不主动判断 isAffecting，但非活动技能是否保有正余量需特定实例初始化/重置，尚未证明，不据此扩 Core。

## 2. 模式与真实异常身份（#9）

卷心籽 `enemy_10065_ftzlc` 的实际 onfire 模式 raw flags `[11,18]` DISARMED+FORCE_DISARMED，是 #9 强制缴械直接生产者。深池逐火战士 `enemy_1288_duskls` 两级及深池逐火护卫 `enemy_1292_duskld` 的余烬出生过渡量 `BufToOwnerDuringAbility` raw `[5,3,8]`，INVINCIBLE/BLOCK_FREE/UNBALANCE_IMMUNE，安装/结束 event2–3 成对；不是余烬全程禁挡。按 [Case109](109-stronghold-enemy-mechanism-contracts.md) 的 BLOCK_FREE 身份统一；隐匿、位移免疫已存在的策略不重复编号。三逐火实际共享模板 `aura.enemy_talent_disabled=1`，原芦苇地图条件/效果不可当卫戍常态。次数生命余烬同 Case11/109，不强行变更核心 maxHP 模型。

掠海漂移体的 Fly mode 实际远程 combat、`ChangeMotionMode` 黑板覆盖、落地的 SwitchMode 与0.5s stun，不是 BLOCK_FREE 或 Levitate 的直接证明；空中索敌身份与地面导航独立，沿 Case110。王庭军精锐术师 Lasso `_ValidForLassoProjectile` 静态实读 raw28 OUT_OF_GROUND，尚无本模式同场可被其合法选择的生产者证据，记关联而非新增缺口；#73205 重复 hit 保持目标，初始化分伤仅在 `_splitDamage && m_maxHitTimes>0` 建 splitter，实际 -1 不可直接推6/8等分。相关样本与方法见 C。

## 3. 周期伤害的非致命、接收时清洗与死亡后区域

逐腐兽 `enemy_1270_nhstlk` 两型实际 Holder2846：10s DOT、首次等待1s、固定100/150法伤，NoSourceDamage MAGICAL/BUFF、applyWay NONE、`_isUndeadable=true`、`_setOriginalSource=false`，不是 skip 或保留真实来源的公式解耦。经过正常计算及接收后每笔非致命，保留接收工作值、在实际 HP 提交阶段按 latest previous 限制该笔扣量。可用现 `vitality.lossCommitting` 精确 request scoped Hook（结束立即撤，嵌套其他笔不继承），不是常驻不死、#8初始FIXED或#22公式源。例：满血10收到100 normal damage，报告保留而最终扣9；另一笔正常伤害不受前者保护。

同模板 event6 ON_APPLYING_MODIFIER 的 IsHeal→FinishBuff，沿 [Case29](29-hp-and-ep-healing-settlement.md) 的普通治疗接收阶段，收到已准入对应 HEAL 包即可结束精确 DOT（满血零实回复亦非理由延后）；EP恢复与自然恢复非 ordinary HP healing。仍遵现项目普通治疗/禁止选择政策，零输入与特殊取消的未核边界不推成全治疗均解除。已有 hp increase receiving 与精确 Effect Ref 有足够构件。

[枯朽战士的死亡污染](../evidence/enemy-e3-b-20261211/config.json#L21397)和[战车的污染弹](../evidence/enemy-e3-c-20261211/config.json#L22298)共用 `polluted_area`。两档固定真伤均取 `SOURCE`。按[客户端指纹](../evidence/projectile-source-20261212/archive.json#L14)核对，#73507 分别传入施放者和弹体，每次触发时 `Buff.get_source` #66564 按[实例身份](18-projectile-source-and-target-lifecycles.md#L45)读取施放者。HP 已归零但尚未回收时仍可能带源。身份失效后，`FixedValueDamage.Execute` #100315 从有源的 #80571 转入无源分支 #80569，固定伤害仍可结算。未实测具体哪一跳跨过回收，也未由此推断击杀奖励。

## 4. 实际地形、次数生命伴生和动态池

`m08` 与3子关有真实 tile_deepsea、`trap_042_tidectrl skillIndex=2`。潜水员/码头水手实际水蚀标记切换依地块与能力，潜水员水中攻+40%、隐匿及免疫，水手另固定伤；独立 `buff_sea`/DEFAULT `under_sea` 竞争，不等于一份全图 attribute。现 tile/terrain、Aura 与每来源 Effect 足够。7 只器伥伴生真实 PropLikeEnemy 且空 combat，沿 Case11/109/110（次数生命与普通获取阻挡的资格分别控制）；沉沙死亡召唤至少1矛头等派生次数/路径/统计由具体内容及共享出生配方定义。活动随队配置并非个体主动召唤。

现有空地 layer、locomotion、EP 爆发/恢复、即刻附伤和独立 DOT 皆以实际绑定组合。本批新独立 Core 编号 0，直接扩展既有 #9；不把 #17 反例及未证实作用范围/外模式标记/特化目标当新增接口。
