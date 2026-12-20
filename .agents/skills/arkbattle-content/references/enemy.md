# 敌人装配与参数

按问题查[职责归属](../../../../docs/architecture/content.md#单位内容的归属)、[命名与构造入口](../../../../docs/architecture/api-conventions.md#内容命名与构造入口)或[敌人资料](../../../../docs/architecture/data.md#敌人静态资料)。

从[首发目录](../../../../docs/content/enemies/README.md#首发目录)定位家族，核对本体时从 `parameters.ts` 和 `unit.ts` 读起。需要确认某关实际出现的配置时，从出兵动作或派生来源反查。

## 1. 从资料到明确的构造配置

批量接入先按完整敌人 ID 对齐名单和原表。新家族按图鉴编号与名称核对 [PRTS 登场活动](https://prts.wiki/w/模板:敌人导航)，沿用[目录命名](../../../../docs/architecture/api-conventions.md#内容命名与构造入口)。共用图鉴只确认家族归属。逐个核对等级、覆盖、Prefab、模式及实际绑定的能力，标出同族差异和跨家族的派生关系。按同一战斗规则查找可复用的程序。

1. 入口用 `selectEnemyData(raw, level, overwrittenData)` 合并等级 0、指定等级和关卡覆写。家族的 `resolve(data: EnemyData)` 从 `fields` 和 `attributes` 读取合并结果，按需从 `layers` 核对 `skills`、`talentBlackboard` 和 `spData`。
2. 家族用 `readEnemyId` 校验支持的完整 ID，用 `assertPrefab` 校验该变体实际绑定的 Prefab，两者可能异名。用 `readBaseParameters` 读取基础属性，按实际能力选用 `readWalkingSpeed`、`readMassLevel` 和 `readActionAttributes`。攻击力和攻击时钟分别读取。核实免疫如何生效，明确拒绝未支持的配置。
3. `Parameters` 只保存构造本体所需的事实。[敌人解析器](../../../../packages/battle/src/content/enemies/resolver.ts)用 `readSpawnFacts(data.fields)` 取得 `notCountInTotal` 和 `lifePointLoss`，交给出兵入口。

**高频误区**　用家族名推断支持的变体，或把原始技能数组当作本次启用的行动列表。

## 2. 划分文件与构造期分派

1. 同一家族的变体放在 `enemies/<debut>/<family>/`。复刻、后续活动新增变体和模式复用沿用原目录。`parameters.ts` 声明支持的 ID，`unit.ts` 的 `create(parameters)` 保留本次实际 ID。仅数值不同的变体共用构造程序，能力差异在家族内装配。
2. 独有的攻击放在 `action.ts`，专属弹道放在 `projectile.ts`，技能或阶段按独立机制拆分。只供一种攻击使用的选敌逻辑留在该攻击内。直接装配已有程序时省去转发文件。提取跨家族程序前按[批次分工](../SKILL.md#组织接入批次)核对适用范围和反例。
3. 基础操作查 `enemies/common/`，完整战斗规则和跨家族标记查 `enemies/mechanics/`。按实际绑定区分施加者、受益者与只查询标记的单位。核对同组反例和组外使用者，例如影刃参与伙友配对，镜眼使用折射。专属收益留在各家族。
4. 在[敌人构造目录](../../../../packages/battle/src/content/enemies/catalog.ts)登记家族的参数和 Unit 工厂。[关卡或玩法](../../../../docs/architecture/level.md#标准组合与外部调用)通过 `EnemyResolver` 使用这些工厂，各自处理抽选、投放条件和覆写。

**高频误区**　放宽参数解析后仍把基础型 ID 写入 Definition，或让敌人自己判断来自哪个关卡池。

## 3. 能力和行动选择

1. 常规敌人从 `Enemy` 组合宿主类型，在 `baseUnit(parameters)` 上独立装配移动、空地层、阻挡、Action、Skill 和特性，用宿主的 `definition` 检查。家族可以保留相同的装配步骤，按具体机制共享程序。核对路线、空间存在、受力、命中体和受阻资格。被阻挡体积按实际配置提供，`blockCnt` 表示阻挡容量。
2. 明确空闲和被阻挡时分别选谁。多个能力同时就绪时，核对[优先级与同级抽选](../../../../docs/research/cases/08-action-eligibility-and-interruption.md#5-固定声明顺序不能完整代替敌人技能选择)。按阻挡关系接战的攻击显式绑定 `engagementAttack`。没有攻击的单位无需占位攻击。选敌、时序与命中按[行动与输出](action-and-output.md)核对。
3. 分开核对[普攻周期与技能独立冷却](../../../../docs/research/cases/08-action-eligibility-and-interruption.md#4-攻击周期与敌人技能-cooldown-不应混用)、[模式绑定与共享 SP](../../../../docs/research/cases/08-action-eligibility-and-interruption.md#83-语义边界)。按实际触发条件组织选择，分别确认禁止启动、中断执行及阶段切换时保留的状态。

**高频误区**　按技能声明顺序选取第一个就绪项，或从远程选敌直接推断有飞行弹道。

## 4. 出生、派生和离场

1. 普通出兵从选中的动作核对敌人引用、路线、偏移和数量。技能或效果派生时，明确子体的身份、属性来源、出生位置、路线和父项结束后的存续。
2. 专属子体放在所属内容的 `summons/`。中立子体按自身能力声明类型，`enemy_` 前缀不能决定其阵营或基型。具有独立出生入口的敌人保留自身构造入口，召唤方负责本次派生条件与传参。
3. 自行创建时接续 `unit.initialize` 返回的状态，按[出生契约](../../../../docs/architecture/schedule.md#从-spawn-到-unit)在 `unit.add` 前分别决定是否登记等待、统计和出口扣血。核对复生是否沿用同一 Unit，按实际终结原因处理死亡、撤离或抵达出口的后继。

**高频误区**　默认子体随召唤方离场，或以一次计数资格判断代替全部出生登记。

## 5. 交付检查

1. 家族备忘与独立测试沿用源码的首发目录和家族名。同步首发目录，在[单内容备忘](../../../../docs/README.md#单内容备忘)列出已支持的 ID、配置边界和已验证的出生路径。按实际入口区分可构造、可出生和整关可运行。
2. 按[四层验收](../../../../packages/battle/test/README.md#content-四层验收)对照已有覆盖。共享规则在所属层验证，变体只补会改变战斗结果的独立场景。
3. 接入出兵时从实际选中的动作或派生来源推进至出生，核对进入战斗的身份与关键行为。存在模式限制时，分别说明候选资格和实际触发条件。

**高频误区**　只验证工厂返回值就认定关卡已接入，或给每个数值变体复制完整战斗测试。
