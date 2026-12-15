# 卫戍经典悬赏 BOSS · 盾、阶段、位移与状态身份（E2）

2026-12-11。`act3autochess V3_1_1` 22家族/23 ID。原表 revision `9a71210244df6a1db918b9637a43418c4727a5fd`，本机 26-11-27 manifest 所选 Enemy、Holder、弹道等实际绑定。[A 大鲍勃至泥岩](../evidence/enemy-e2-a-20261211/README.md)、[B 巨大的丑东西至迷路的巨像](../evidence/enemy-e2-b-20261211/README.md)、[C 喷气人至纠缠藤蔓](../evidence/enemy-e2-c-20261211/README.md)。所有题定 ID 通过活动 `effectBuffInfoDataDict.enemyeffect_b_*` 的 `add_enemy_kill_gain_coin` 下局追加；60 非教学关卡没有对应静态 EnemyDBRef。普通 DB 等级是候选，不宣称已得运行时悬赏等级、额外词条、XLua 或实机验证。

## 1. 类型限定分层额度（既有 #14）

鼠王 `enemy_1509_mousek` 实际 PassiveBuffAbility 9033263578420503865 依次安装 `mousek_shield[a,b,c]`，Holder270/271、MAGICAL、dynamic=true。三份各有额度，**最后一份耗尽**才切 NoShield 模式而丧失初态防御。泥岩 `enemy_1511_mdrock` 实际 Shield PassiveBuff3170722441417348749、Holder173 event0 按刷新移除、重建三份 Holder175/174，仅末份结束关联 MaxHP/ASPD 效果；17/15s（相应 DB 级）另有刷新 EnemySkill。自在 `enemy_1517_xi` 亦有三份物理/法术容量盾。实际配置与 Case86、Case109 同一按最终 HP damage type 的筛选契约，不额外增 Core 盾机制。

接收类型须在扣额度前筛选；三份各有独立 Effect Ref、优先顺序、额度耗空和结束后继。现 `packages/battle/src/core/effects/protection/barrier.ts` 的独立额度及生命周期、属性回复/HP 比例政策负责其余部分。例：第一份耗完而末份仍在，不撤父盾属性；物伤命中鼠王不消耗其法术盾，不能先扣后恢复。泥岩储层每次攻击前的 Holder effect 与实损后计数也不等价。

## 2. 获取/维持阻挡、特殊身份及显式解除（#9）

弑君者 `enemy_1502_crowns` Blink 实际 ActiveBuffAbility raw flag3 BLOCK_FREE。定向原生 BlinkNode #103896 距离分支调用 #78707 PredictFuturePosition、CheckPassable，已有阻挡时明确 ReleaseBlock；因此不把 Blink 一律算成 #12 保留阻挡的在场 Change，沿 appear、route 预测/重分配、限制及显式解绑建模。锏 `enemy_1525_blkswb` 实际 raw 3、18 BLOCK_FREE/FORCE_DISARMED；喷气人 `enemy_2004_balloon` 的飞行/落地阶段各自有真实 BLOCK_FREE、UNBALANCE_IMMUNE；近地悬浮用 AIR 被选层 + 地面寻路，不能冒充被 Levitate 特效控制。延续 [Case109](109-stronghold-enemy-mechanism-contracts.md) 的统一标准身份；移动免疫已有限制位，不另起 Core。

扎罗 `enemy_1535_wlfmster` 生产 raw27 NOT_WITHDRAWABLE，`deployable.retreatRestrictions` 可表达禁止手动退场；若需统一身份/免疫查询归 #9 子项，不能扩大为所有退场免疫或新命令。丑东西飞鸟模式实际 `_combat=null`：原生 Enemy.CheckBlockableWithoutCheckRange #78688 slot149→Enemy.get_hasCombat→Unit.get_hasCombat #79836（当前 mode +0x210、combat +0x38），缺 combat 拒绝普通阻挡，而非靠地空判断。现 blocker/blockable 资格及 mode 内容组织足以组合。

## 3. 多阶段、血线跳跃与路线

锏实际 HpRatioTrigger 在单笔重伤跨多个阈值时，本次只触发一次，times 跳到 `floor(差/阈值)+1`；后续实际血线仍以跳后计数为准，不为每道中间阈值重复结算。各直接方法、字段见 B。可用 Content 接收/应用 Hook 和私有计数，不能从多个血条 UI 推出 Core 多生命模型。腐败/凋零联动、丑东西变形、杰斯顿复活、自在相位等沿既有同实例复活/父子效应/能力切换（[Case11](11-damage-apply-and-hp-application.md)），本批没有新 Unit 静默续接已支付技能期的证据。复仇者插入路径点沿 [Case31](31-route-operations-and-state.md)；不能把静态同关的 PATROL 读成动态悬赏一定拥有。

## 4. 环境来源与状态清洗边界

陷落雪祀 `enemy_2050_smsha` 是实际敌方寒冷→冻结组合的生产关联，归既有 #20 的状态构成，不是灵知/9024按身份清洗的直接消费者；馈赠同阵营10%法伤且实际施 buff，主/后跳排除自身，HP 请求不硬限制阵营。扎罗 BleedingDamagePerSec 实际无源、skip、MAX_HP×0.3×clamp(已触发时间/40,0,1)×interval，非带另一真实归属的 #22 分离输入。纠缠藤蔓 `enemy_2052_smgia` 实际环境伤害脆弱；既有 Nature=ENVIRONMENT、HP Hook 和 Effect 可组合。首笔新装脆弱不加入当前同容器接收派发（[Case03](03-dispatch-and-nested-settlement.md) 的既有原生候选政策推导），已有脆弱仍按候选，刷新同组细时序未核到，不另立 Core。

邪魔的利刃的国度标记地块、攻速及随机选格由 Content 管理；共享地块状态生命周期证据见 C（最终 source 退场时全局 buff 自动移除的静态路径未完全闭合）。墓碑远程伤害×.4与 MAX_HP×.1 全类盾是实际绑定；经典地图全场攻防/DP/CD减益属于地图效果，不能移植成该悬赏敌自身能力。泥岩留声机有真实条件技能，但本模式没有 `trap_014_tower` 可供抢占；不据外模式地块装置行为新增卫戍 Core 缺口。鼠王十字范围是两个轴对齐 Box 并集，同一目标一次，不命中 #24 任意方向几何。

## 5. 结论与限制

无独立新增 Core 编号。新增实名消费者/生产关联归原 #9、#14、#20。敌技共享 SP/独立 CD、显式目标/终止行为沿 Case08、Case109。不同普通关卡 DB、未核热更、动态悬赏等级及特化选择器 fallback 明示为证据限制，并未作为确定 Core 边界。上列机制均有会改变战术结果的输入区别，不依赖视觉、音效、BOSS 血条展现或本地对象类名来立接口。
