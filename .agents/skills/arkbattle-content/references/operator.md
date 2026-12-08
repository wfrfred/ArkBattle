# 干员接入

按 [Unit 与 Capability 的类型约束](../../../../docs/architecture/content.md#unit-与-capability-的类型约束) 和[内容归属](../../../../docs/architecture/content.md#单位内容的归属) 装配干员及专属召唤物。按上述契约的干员文件入口与行为归属组织。技能入口统一按槽位命名；`skill.ts` 与按槽拆分互斥，复杂技能按需使用 `sN/`，不为对称建空文件。

## 决策步骤

1. **身份与目录**：从 `character_table.json` 确认 ID、基础职业与子职业，按本地 Profession/SubProfession 标识命名 `src/content/operators/{profession}/{subprofession}/{unit}/`。原表标识与本地标识不同时以后者为准，额外职业不改变目录归属。
2. **配置与参数**：`resolve(configuration, tables)` 仅解析实际行为所需的属性、技能、天赋、模组及召唤物参数。核对养成和所选配置的实际生效范围；Configuration 与 SkillSelection 分开，无技能者不要求技能选择，无模组用 `null`。Parameters 是版本内纯数据中间值，不是逐干员的序列化协议。详见[干员静态资料](../../../../docs/architecture/data.md#干员静态资料)。
3. **分支与能力**：核对原表／PRTS 基础特性及 X／Y 一级模组特性（包括隐藏天赋载体），已核实行为共性从首名接入即归子职业；直接标准配置不另包装。选择适用的基型、能力配置及元素爆发预设，高台及零阻挡干员仍有 Blocker。显式装配实际所需的行为，保留各干员的真实差异。
4. **技能**：多技能的 `Parameters["skill"]` 以 `type: "S1" | "S2" | "S3"` 判别实际分支，`unit.ts` 按技能槽显式选择行为工厂，不以可空字段反推技能身份。调度由技能构造声明；解析分支通过 `resolveSp(level, recovery)` 校验原表 spType，无 SP 用 `null` 校验零资源，保留实际等级数值。明确持续时间／弹药及结束条件。
5. **行动与输出**：按[普通攻击与技能切换](../../../../docs/architecture/action.md#8-普通攻击释放-hook-与移动) 判断独立行动与替代行为。专属攻击形态内聚于技能模块，普攻不反向读取技能激活状态；共享同一攻击时钟的常规强力击选用替代型攻击组合器。明确锁定、释放、命中及成功结算的区别、伤害请求分类与 [Resource](../../../../docs/architecture/resource.md) 的接收和归属规则，按实际机制选择工厂；普通伤害使用 [HP Damage Request 构造入口](../../../../src/core/battle/resource/hp/damage/index.ts)，由具体输出程序明确威力采样、快照回退、穿透、归属及命中附件。
6. **生命周期**：明确跨宿主 Effect 的分组、来源与依赖，核对切招、效果结束、撤退、死亡及再部署时的状态留存与清理。
7. **Card 与编队**：用同一份 Parameters 分别提供 `create(parameters)` 与 `createCard(parameters)`。普通 Card 在 unit.ts 选用标准工厂，有专属规则或 Hook 才组织 card.ts；编队级效果由所属模块单独提供初始效果入口，不绑定 Card 初始化或 Unit 入场。调用者通过 Battle.initialCard 配对并与关卡输入合并；预置 Unit 不需要 Card，不维护普通干员中心映射。
8. **专属召唤物**：归所属干员的 `summons/`，按实际资料声明 `TOKEN` 等职业能力；受选类别与职业独立。核实属性继承的实时值或历史快照、生成与依赖、费用、部署位、库存、冷却、资格、返费及离场清理，不默认复用普通干员卡。

## 共享入口

通用 Core、攻击及效果工厂见 [共享入口索引](../../../../docs/architecture/content.md#core-标准机制与-content-共享工厂)。按本次机制查阅，不复制类型和签名。

| 目的 | 入口 |
| --- | --- |
| 职业及子职业标识 | [classification/professions.ts](../../../../src/core/unit/capability/classification/professions.ts) |
| 原表读取与养成解析 | [data/load.ts](../../../../src/data/load.ts)（loadTables）、[operators/common/parameters/](../../../../src/content/operators/common/parameters/) |
| 基型与能力配置 | [operators/common/unit.ts](../../../../src/content/operators/common/unit.ts)、[content/common/capabilities.ts](../../../../src/content/common/capabilities.ts) |
| Card 与基础费用 | [operators/common/card.ts](../../../../src/content/operators/common/card.ts) |
| 选敌资格与空间组合、仇恨及普通近战策略 | [core/battle/targeting/](../../../../src/core/battle/targeting/)、[content/common/targeting.ts](../../../../src/content/common/targeting.ts) |

行为测试按基础职业和子职业放在 `test/content/operators/` 下；按[测试规范](../../../../test/README.md#content-四层验收)确定单干员验收范围。
