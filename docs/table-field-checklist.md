# 原表字段与 Content 参数审查清单

范围：固定游戏资料版本 `17759cc8`，目前已接入的 28 名干员／55 个技能槽及现有关卡、敌人、装置和 Web 数据消费者。清单记录待处理的审查结果，不替代 [架构契约](architecture/content.md) 或[机制缺口](architecture/tactical-semantics.md)。未勾选项不代表已经同意修改现有语义。

原则：具体 Content 声明已核实的固有行为结构；原表提供本次构造真正需要的数值、解锁和场景差异。保留必要的数据入口校验，不因当前值恰好恒定而删除有实际消费者的配置，也不因原表存在字段就将其透传为行为参数。

## 已完成

- [x] **技能调度与原表分类解耦**：`Trigger` 采用 MANUAL／AUTO／PASSIVE／CONTENT 四态；删除 `autoSchedule`、`SkillLevel.trigger` 及各干员 Parameters 的透传，具体技能声明调度，Web 的 CONTENT 投影为 AUTO。`57b9fb99`，55 个技能槽变更原表 `skillType` 的回归及全量验收通过。

## 优先处理：技能解析与资源契约

- [ ] **SP 回复机制与数值分离**：[技能等级解析](../src/content/operators/common/parameters/skill.ts) 将原表 `spType` 直接转换为 Core `Recovery`。当前 55 槽中 TIME 42、ACTION 5、HIT 2、无 SP 被动 6，实际回复来源不随已支持技能等级变化。建议由具体技能声明回复来源，有实际消费的初始 SP、费用、容量／充能与回复增量仍由原表解析；保留 Core Recovery 的 Hook、计时与回复资格契约。完整原表存在未接入的等级变例，不预设未来政策。
- [ ] **有无 SP 的结构**：[云迹](../src/content/operators/specialist/skyranger/cloudtrail/flight.ts) S1 装配了零容量 NONE SP，而宴 S2、野鬃 S1 等使用 `sp: null`。清理不被消费的被动 SP 参数，区分无资源与存在但不自然回复的资源；确认回复结果、HUD、外部回复与测试行为后修改。
- [ ] **持续类型支持边界**：所有已支持技能的原表 `durationType` 均为 NONE，共享解析器也接受 AMMO，但仅泥岩、玫兰莎、艾雅法拉、罗比菈塔明确拒绝。统一当前普通技能的支持边界；未来实际接入 AMMO 时由对应机制解释预算。不以 `duration=0/-1` 推断生命周期（点燃、泥岩 S2、夏栎 S1 等有不同结束契约）；实际时长数值保留。
- [ ] **Prefab 身份读取**：[技能等级解析](../src/content/operators/common/parameters/skill.ts) 强制读取 `prefabId`，现只有艾雅法拉校验其与 SkillID 的对应关系。原生通用技能的 SkillID 与 Prefab 名不必相同。评估移除共享出参及通用校验，仅在确有绑定约束时于具体解析入口核对。

## 具体干员参数问题

- [ ] **野鬃返费政策**：[参数](../src/content/operators/vanguard/charger/wild-mane/parameters.ts) 将 `withdraw_cost_recover_ratio === 1` 当作 `fullRefund` 开关，但[冲锋手特性](../src/content/operators/vanguard/charger/trait.ts) 固定返费率 1，只切换 BASE_COST／DEPLOYMENT_COST 上限。已支持 X 模组明确选择上限；必要时拒绝不支持的费率，不把数值误当作政策类型。
- [ ] **云迹模式范围**：[参数](../src/content/operators/specialist/skyranger/cloudtrail/parameters.ts) 使用 `level.range ?? range`；两个技能均有独立范围，缺失数据不应静默回退到普通范围。
- [ ] **褐果 S2 时长单位**：[参数](../src/content/operators/medic/wandering-medic/chestnut/parameters.ts) 传入秒数，[技能](../src/content/operators/medic/wandering-medic/chestnut/skill.ts) 每次激活换算；在解析阶段统一转换为 ticks。
- [ ] **数值黑板入口一致性**：泥岩、玫兰莎的专属数值读取未完整检查 `valueStr`，艾雅法拉重复实现共享读取规则。复用[黑板工具](../src/content/operators/common/parameters/blackboard.ts)，只对确有可选项的读取处理缺省。
- [ ] **造型仪属性契约**：[罗比菈塔参数](../src/content/operators/supporter/artificer/roberta/parameters.ts) 将完整成长属性传给造型仪，ATK、攻速、基础攻击间隔、阻挡数无对应实际能力消费者。裁剪专属召唤物出参，不复制成长解析器。
- [ ] **技能身份绑定入口**：泥岩／玫兰莎仅按支持的 skillIndex 选择本来技能程序；若替换原表槽位，可能未拒绝其他 SkillID。按确切受支持的技能身份核对入口；顺便检查共享解析器与 `selectSkill` 的重复身份校验。固定原表下无现行战斗错误。

## 非干员资料与装配（另行确认边界）

- [ ] **固定预置装置的技能解析**：[predefined.ts](../src/content/level/predefined.ts) 工事、射击台解析完整技能黑板，仅确认空黑板。实际机制已在装置声明；考虑改为窄的绑定／不支持覆写检查，保持外部输入的合法支持边界。
- [ ] **固定地块行为与原始 Prefab**：[map.ts](../src/content/level/map.ts) 按装配输入反复解释 `_advancedBuildableMask`／`_forceBoxCollider`。已确认固有规则可归 Content；但当前公共入口与测试明确支持自定义 Prefab 覆写。先确认规范化地图配置的归属和兼容策略，再调整接口，不删除实际关卡差异。
- [ ] **Prefab 索引**：[data/prefab.ts](../src/data/prefab.ts) 构造无现有消费者的 `objects` 索引；随地块 Prefab 入口取舍处理，核对公开接口。
- [ ] **固定出生政策与引用字段**：猎狗、弩手的 `delayToBornTicks: 0` 仅被拒绝非零的调度入口消费；`EnemyReference.useDb` 验证为 true 后无下游消费者。评估保留入口校验、删除不必要透传。Web Sandbox 自行构造出生计划但序列化完整敌人出生参数，属于次要冗余。

## 有意保留的解析

- 成长、真实 SP 数值、普通／技能时长、范围、潜能、信赖、模组／天赋候选及解锁差异；不因数值在某些技能内恒定而硬编码。野鬃 E1/E2 `flag`、砾的 1/1+ 天赋、造型仪护盾数均表达实际成长变化。
- 宴和野鬃模组占用原天赋索引但旧行为仍存在，按已有机制证据选择候选；不机械统一覆盖程序。
- 宴 S2 的 `respawn_time=1`、深水 `skill_max_trigger_time=1` 属当前未支持非恒等倍率／多次发动的输入边界；不将移除透传与删除守卫混为一谈。
- 敌人等级、属性、真实关卡覆写、路线／调度、地形、装置数值及黑板，和 Web 的 SkillID→Spine 槽映射，都有实际消费者。保留完整原表，避免提前解释未使用字段。
