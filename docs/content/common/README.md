# Content 公共原语与配方

本页是 [跨类别公共设施](../../../src/content/common/)、[干员类别公共设施](../../../src/content/operators/common/) 与[敌人类别公共设施](../../../src/content/enemies/common/)的实时目录。公共原语表达同一机制族的基础操作，配方组合已有原语；具体 Content 显式选用并提供真实参数，不以本目录代替 Core 标准契约或全部具体行为。归属见 [Content](../../architecture/content.md#内容目录与共享规则)，分支共有机制见所属子职业 README。

每项按实际适用范围、关键差异和代表验收登记。接口签名以链接源码为准；设施新增或改变时更新本页及对应领域文档，不在 Skill 中重复维护目录。下列 L2 是已有的主要验收入口，无独立 L2 的配置/查询不为目录补造测试。

## 工厂与领域入口

Core 的合法 [Unit 变更与批量写回](../../architecture/api-conventions.md#51-unit-完整操作与批量变更)、[Effect 组合与期限](../../architecture/effect.md)、[标准效果](../../../src/core/effects/)、[查询与局部计算](../../architecture/functional-core.md#查询与局部计算)、[数据读取与换算](../../architecture/data.md#共享读取与换算) 是 Content 的基础入口。标准机制以所属 Core Definition 和完整操作为准，不在公共层重建竞争/身份契约。伤害及治疗请求的分类、来源、威力采样、命中、归属遵循 [Resource](../../architecture/resource.md#请求分类)；具体输出程序选择合法入口。

## 能力与类别内共享

| 入口 | 适用与边界 | 验收 |
| --- | --- | --- |
| [capabilities.ts](../../../src/content/common/capabilities.ts) | 独立能力配置片段（targetable、vitality、offense、actionAttributes、elemental）而非通用 Unit 模板；调用者声明实际能力、受选类别/仇恨、各项数值、元素容量/两种抗性及爆发表。元素默认自然损伤回复速率 0、爆发回复速度 1 是共同配置，不代具体内容选择爆发预设。 | 所属 Core 能力及 [Roster](../../../test/content/operators/roster.test.js) 冒烟，无独立 L2。 |
| [tags.ts](../../../src/content/common/tags.ts) | 原表身份标签及主/副 power 所属国家、组织、队伍读取、去重；空值按已知表表示处理。FilterTag 与 GroupTag 不互作兜底，不承载非标签概念。 | [tags.test.js](../../../test/content/common/tags.test.js)、[parameters.test.js](../../../test/content/operators/parameters.test.js) |
| [敌人参数](../../../src/content/enemies/common/parameters.ts)与[基础装配](../../../src/content/enemies/common/unit.ts) | baseUnit 只装配敌人基础能力。家族按需读取步行或飞行速度、重量及行动时钟，分别声明空地层、移动、阻挡和行动。`readTalentBlackboard` 逐层按键合并天赋黑板。 | [参数继承](../../../test/content/enemies/parameters.test.js)、[无攻击单位](../../../test/content/enemies/ghost-leader.test.js) |
| [敌人运动](../../../src/content/enemies/common/movement.ts)与[入场 Hook](../../../src/content/enemies/common/hook.ts) | `standardLocomotion` 与 `droneLocomotion` 提供两套转向参数。`standardShiftable` 接受普通受力，`kinematicShiftable` 保留重量并拒绝失衡。faceRouteOnEntry 选择入场朝向，stopDuringAction 在行动执行期间限制移动。innateImmunities 按合并后的配置登记沉默、沉睡、眩晕、冻结与浮空免疫。 | [行进与接战](../../../test/content/enemies.test.js) |
| [单体近战输出](../../../src/content/common/actions/melee.ts) | `meleeOutput` 对锁定目标结算一次指定类型的近战伤害，沿用本轮命中结果，输出时读取攻击力。干员和敌人分别组织选敌及时序。 | [近战攻击](../../../test/content/operators/melee-attack.test.js) |
| [敌人单体追踪弹](../../../src/content/enemies/common/projectile.ts) | `trackingOutput` 发射可变速、可消除的单体追踪弹，命中时优先取当前攻击力，来源离场后使用发射快照。弹速与寿命由弹体提供，伤害类型由攻击指定。 | [Dor-β号复制体](../enemies/dor-replica.md)、[法术大师](../enemies/arts-master.md) |
| [敌人接战攻击](../../../src/content/enemies/common/attack.ts) | `blockerStrike` 规定按阻挡关系选敌、面向和单次释放时序。`createBlockerAttack` 接入标准近战输出，攻击身份、伤害类型、时序与缩放上限由调用者给出。 | [普通步行](../enemies/README.md#普通步行) |
| [敌人选敌](../../../src/content/enemies/common/targeting.ts) | `selectBlocker` 直选当前阻挡者，`selectRangedTarget` 在圆形范围内按指定层和仇恨取一个目标。`selectBlockerOrRangedTarget` 供同一攻击受阻时改选阻挡者。 | [弩手](../../../test/content/enemies.test.js)、[Dor-β号复制体](../../../test/content/enemies/dor-replica.test.js) |
| [敌人光环](../../../src/content/enemies/common/aura.ts) | `protectiveAura` 为御4、护障提供不含自身的同阵营防护光环，同组竞争。寒霜和厨师自行选择受者与贡献。 | [护障](../enemies/barrier-drone.md)、[寒霜](../enemies/frost-drone.md) |
| [敌人周期被动](../../../src/content/enemies/common/periodic.ts) | `periodicPassive` 入场登记，等一个完整周期后按生效 Tick 触发。暂停期间保留余量，触发时重读宿主。 | [访问团持盾者](../enemies/delegation-shieldbearer.md)、[水手](../enemies/adventure-sailor.md)、[管乐家](../enemies/wind-instrumentalist.md) |
| [敌人隐匿](../../../src/content/enemies/common/invisibility.ts) | `createInvisibility` 负责阻挡解除后恢复隐匿，新显形覆盖旧计时。攻击是否显形及替代效果由家族决定。 | [隐形术师](../enemies/invisible-caster.md)、[潜伏者](../enemies/lurker.md) |
| [折射](../../../src/content/enemies/common/refraction.ts) | 同一可沉默法抗贡献和有效身份查询，镜眼单独负责反制。 | [镜眼](../enemies/mirror-eye.md) |
| [暴露](../../../src/content/enemies/common/exposure.ts) | `createExposure` 按同一黑板安装暴露标记及普通脆弱，目标选择和触发时点由家族决定。 | [远眺](../enemies/lookout.md)、[重装侦察兵](../enemies/heavy-scout.md) |
| [死亡弹](../../../src/content/enemies/common/death-projectile.ts) | `deathProjectile` 在死亡时判断沉默并交给发射程序。`deathBlast` 记录攻击力，延迟一秒重查地面范围。普通爆炸用 `physicalSplash`，寒冷的先后次序由冰爆虫决定。 | [冰爆虫](../enemies/chill-originium-slug.md)、[蚀裂](../enemies/simulated-corrosion.md) |
| [冻结增伤](../../../src/content/enemies/common/frozen-attack.ts) | 同源 `snsbr_t_1` 在来源公式阶段读取有效冻结，倍率 1 跳过登记。 | [雪怪小队](../enemies/yeti-squadron.md)、[萨卡兹刀兵](../enemies/sarkaz-swordsman.md) |
| [元素附伤](../../../src/content/enemies/common/elemental-damage.ts) | `createElementalBlockerAttack` 复用近战时序，主伤害之后按攻击力独立结算损伤。弹道与收音师的时点由各自程序决定。 | [王庭军战士](../enemies/sarkaz-royal-warrior.md)、[灼热源石虫](../enemies/blazing-originium-slug.md) |
| [敌人技能初冷](../../../src/content/enemies/common/hook.ts) | `initialCooldown` 将指定行动的初次等待按本地 Tick 交给运行时冷却。 | [独立技能时钟](../enemies/README.md#特殊攻击与技能) |
| [竞演隐匿](../../../src/content/enemies/common/festival-invisibility.ts) | Holder 1779 同时管理隐匿、友方不可选及隐匿免疫的联动。 | [业余竞演者](../enemies/amateur-performer.md)、[节日爵士乐手](../enemies/festival-saxophonist.md) |
| [显形切换](../../../src/content/enemies/common/revealed-mode.ts) | 每 9 Tick 读取有效隐匿，切换时取消当前动作，家族自行选择新模式的攻击。 | [节日爵士乐手](../enemies/festival-saxophonist.md)、[假想敌骨刺](../enemies/simulated-spine.md) |
| [自惧](../../../src/content/enemies/common/self-fear.ts) | 首次到达半血时获得独立计时的恐惧与加速。 | [萨科塔之翼](../enemies/sankta-wing.md)、[萨科塔之眼](../enemies/sankta-eye.md)、[萨科塔昂首](../enemies/sankta-leviathan.md) |
| [正面防护](../../../src/content/enemies/common/frontal-protection.ts) | 按伤害来源当前格列与朝向减免来自正面的物理和法术伤害。 | [心虚设计师](../enemies/guilty-designer.md)、[圆仔](../enemies/yuan-zai.md) |
| [拾魂](../../../src/content/enemies/common/soul.ts) | 接触同阵营涡流时预占标记，存魂成功后处决，最多持有三层。消耗时机由各自技能决定。 | [涡流](../enemies/soul-vortex.md)、[聚焦魂灵残迹](../enemies/focusing-soul-remnant.md)、[注能魂灵法骸](../enemies/infused-soul-husk.md) |
| [攻回替代普攻](../../../src/content/enemies/common/charged-strike.ts) | `chargedStrike` 在同一普攻周期中选择普通轮或强化轮，按技力和技能独立冷却判定。两种眩晕攻击还共用 `stunCombat`。 | [粉碎攻坚手](../enemies/defense-crusher.md)、[码头水手](../enemies/dock-sailor.md)、[无胄盟清扫小队](../enemies/armorless-union-cleanup-squad.md) |
| [寻路者强化射击](../../../src/content/enemies/common/headshot.ts) | 释放扣除一点技力，各种射击共享攻击周期。阵地破坏者与信使按空闲、阻挡和技力切换近远模式，狙击手自行选择射击。 | [狙击手](../enemies/pathfinder-sniper.md)、[阵地破坏者](../enemies/pathfinder-breaker.md)、[信使](../enemies/pathfinder-messenger.md) |
| [禁锢](../../../src/content/enemies/common/confinement.ts) | 释放前从禁锢计数进入警示。最后一击或强制解放均结束禁锢，交由家族授予解放增益。 | [囚犯](../enemies/prisoner.md)、[重犯](../enemies/recidivist.md) |
| [伙友配对](../../../src/content/enemies/common/duo.ts) | 同阵营伙伴在范围内逐源授予配对标记，首份生效和最后一份失效时协调各自能力。 | [卫队](../enemies/dublinn-guard.md)、[影刃](../enemies/dublinn-shadowblade.md) |
| [枯朽污染区](../../../src/content/enemies/common/pollution.ts) | 独立区域接触授予同组竞争的污染，每跳按目标所在地势计算真实伤害。落点和寿命由施加者决定。 | [枯朽战士](../enemies/sarkaz-withered-warrior.md)、[枯朽战车](../enemies/sarkaz-withered-tank.md) |
| [十字射击](../../../src/content/enemies/common/cross-shot.ts) | 按十字范围瞄准，独立直行弹命中沿途首个合格目标。连射次数和命中效果由家族定义。 | [速射轻弩手](../enemies/rapid-crossbowman.md)、[重弩突袭者](../enemies/heavy-crossbow-raider.md) |
| [冲锋](../../../src/content/enemies/common/charge.ts) | 按周期累积移速，首击按结算时的移动速度追加同轮伤害并结束冲锋。自主接触冲撞另行触发。 | [萨卡兹穿刺手](../enemies/sarkaz-lancer.md)、[狂暴凶豕兽](../enemies/raging-boar.md)、[赏金猎人“骑士”](../enemies/bounty-hunter-knight.md) |
| [敌人派生](../../../src/content/enemies/common/summon.ts) | 构造子体、接续主路线与游标，按落点及延迟分别生成，登记等待和漏怪扣血。 | [出餐终端](../enemies/meal-terminal.md)、[术师快艇](../enemies/caster-speedboat.md) |
| [变异体分裂](../../../src/content/enemies/common/infestation.ts) | 读取黑板中的分裂子体配置，在非坠落死亡时检查沉默。 | [变异沙地兽](../enemies/mutant-sand-beast.md)、[变异岩蛛](../enemies/mutant-rock-spider.md) |
| [同体复生](../../../src/content/enemies/common/rebirth.ts) | 先保留致命一击后的原实例，再按过渡期恢复生命。次数形态可在复生前被击破。 | [守墓石像](../enemies/gravekeeper-gargoyle.md)、[假想敌再生](../enemies/simulated-regeneration.md) |
| [余烬](../../../src/content/enemies/common/ember.ts) | 逐火者转入次数生命时缴械、隐匿，受阻后重新计时。 | [逐火战士](../enemies/dublinn-flamechaser.md)、[逐火护卫](../enemies/dublinn-flamechaser-guard.md) |
| [次数生命](../../../src/content/common/effects/hit-count.ts) | 每笔正扣血量提交 1 点，普通治疗和正向调整保留接收量且不回血。有效身份供上限窃取资格查询。 | [铁灯盘](../enemies/iron-lampstand.md)、[余音](../enemies/reverberation.md)、[隐德来希](../operators/guard/reaper/entelechia.md) |
| [器伥](../../../src/content/enemies/common/waregeist.ts) | 按母体资料匹配伴生物，逐只抽取落点和延迟。 | [磨砻](../enemies/waregeist-seal.md)、[沉沙](../enemies/waregeist-spear.md) |
| [子裔派生](../../../src/content/enemies/common/bloodline.ts) | 按各自黑板选择子体和死亡派生数量。 | [子裔战士](../enemies/sarkaz-bloodline-warrior.md)、[新生血裔](../enemies/newborn-bloodline.md) |
| [运载](../../../src/content/enemies/common/transport.ts) | 装载既有乘员，暂停路线并独立登记座位和减速，卸载时处理路线交接和现身。 | [木驮兽](../enemies/ilion-wooden-burdenbeast.md)、[越长尘](../enemies/yuechangchen.md) |
| [operators/common/parameters/](../../../src/content/operators/common/parameters/) | resolveStandard 与配置、属性/信赖、范围、技能、候选/天赋/特性、模组解析；从 Configuration、SkillSelection、原表和具体支持模组列表获取选定静态事实。resolveSp 核对真实回复方式；无 SP 按合法占位返回 null。具体内容解释黑板、验证支持范围、构造技能行为；不由解析器从 skillType 推导调度。见 [Data](../../architecture/data.md#干员静态资料)。 | [parameters.test.js](../../../test/content/operators/parameters.test.js)、[Roster](../../../test/content/operators/roster.test.js) |
| [operators/common/unit.ts](../../../src/content/operators/common/unit.ts)、[card.ts](../../../src/content/operators/common/card.ts) | 标准普通干员基型、基于同一份解析资料的普通 Card。`range` 保留原表精英阶段范围，天赋或模组通过 `rangeOverride` 指定作战默认范围，`phaseRange` 只读前者。普通卡 UNIQUE、单在场，绑定 [`standardDeployment`](../../architecture/deployment.md#卡牌投放行为)，用 `acceptsUnitPlacement` 检查部署类型和场地许可，返费由具体内容选择。`createWithTalent` 在普通卡上登记可空的固有初始化程序，`initialChange` 将 Unit Change 包装为默认优先级的 [Card 初始化 Hook](../../architecture/deployment.md#初始化快照)。模式专属卡及召唤物不默认复用。 | [Roster](../../../test/content/operators/roster.test.js)，部署细节归 Core；无独立 L2。 |
| [整场技能次数](../../../src/content/operators/common/skill-uses.ts) | 使用全局发动上限的技能在 [activationStarted](../../architecture/hook-priorities.md#skillactivationstarted) 记一次。发动前的开场中断不计，支付后的同步取消照计。次数随 UNIQUE 卡保留，无关联卡的独立 Unit 使用自身技能状态计数。上限耗尽后限制常规技力回复，强制补满仍须通过发动资格检查。 | [淬羽赫默 S3](../../../test/content/operators/supporter/abjurer/silence-the-paradigmatic.test.js)、[医疗阿米娅 S2](../../../test/content/operators/medic/incantation-medic/amiya.test.js) |
| [originCost / firstDeploymentAdjustment](../../../src/content/operators/common/card.ts) | originCost 查询关联 Card 初始化静态费用（无卡 null，不等于 0），不计运行贡献/再部署涨费/最终折算；首次部署折算在成功扣费后撤销本次最终费调整，不污染原始费与普通 Card 工厂。 | L4 由[砾](../operators/specialist/executor/gravel.md)验收原始费用，由[截云](../operators/sniper/artilleryman/jieyun.md)验收首次部署折算。[历阵锐枪芬](../operators/vanguard/charger/fang-the-fire-sharpened.md)验收撤退后的全队减费与共享消耗。 |
| [operators/common/roster.ts](../../../src/content/operators/common/roster.ts) | `profession`、`isOperator`、`alliedGroup` 按卡定义读取基础职业和友方阵营资格。`setRosterBonus` 以来源 ID 登记静态属性变更，覆盖现有牌、后加入的牌及已部署单位。场下与正式部署共用初始化快照。登记与撤销时统一传入带 `@card/` 前缀的贡献 ID，避免与采样战斗本地 ID 冲突。`removeRosterBonus` 撤销该来源并清理在场贡献。只用于资格由卡定义决定且启用期间稳定的编队加成。 | [艾雅法拉](../../../test/content/operators/caster/core-caster/eyjafjalla.test.js)、[斯卡蒂](../../../test/content/operators/guard/dreadnought/skadi.test.js) |
| [forced-retreat.ts](../../../src/content/operators/common/forced-retreat.ts) | 干员技能或天赋强制撤退时，对尚在场的宿主按当前规则返费，再以 RETREAT 离场。跳过玩家主动撤退资格检查。何时触发、倒计时与状态清理由调用者决定。 | [史尔特尔](../../../test/content/operators/guard/arts-fighter/surtr.test.js)、[耀骑士临光](../../../test/content/operators/guard/dreadnought/nearl-the-radiant-knight.test.js) |
| [rally-point.ts](../../../src/content/operators/common/rally-point.ts) | 战术家援军原地再生完成时的战场通知。保留原 Unit 身份，独立于入场。 | [UNY-Y 邻格刷新](../../../test/content/operators/defender/juggernaut/trait.test.js) |
| [summon-owner.ts](../../../src/content/operators/common/summon-owner.ts) | 主人优先取关联 Card 的稳定身份，否则取预置 Unit 的实例身份；`activeOwner` 查询当前 ACTIVE 主人，`requireActiveOwner` 要求三种选卡目的均有 ACTIVE 主人。供牌和召唤物去留归分支或个体。 | 工匠/战术家实际分支验收，无独立 L2。 |
| [conditional-camouflage.ts](../../../src/content/operators/common/conditional-camouflage.ts) | 固定步长复查出向阻挡，仅维护父效果自己的迷彩。父项停用或同步重启时回收旧轮子项。组规则、周期与首次检查时点由施加者决定。 | [乌啾](../../../test/content/operators/medic/chain-medic/ukusik.test.js)、[忍冬](../../../test/content/operators/vanguard/pioneer/vulpisfoglia.test.js) |

## 干员公共技能

[skills.ts](../../../src/content/operators/common/skills.ts) 只实现下表具名的手动公共技能。各入口用原表 ID 的字面量类型限定调用范围。解析器在匹配 ID 后构造参数，保留精确身份。技能激活时按原 ID 登记贡献，到期或中断时撤销，保留原有普攻或治疗。见[公共技能回归](../../../test/content/operators/common-skills.test.js)。

专属技能自行管理触发、增益和收尾。即使增益相同，[铃兰 S1](../operators/supporter/decel-binder/suzuran.md)、[安洁莉娜 S1](../operators/supporter/decel-binder/angelina.md)和[归溟幽灵鲨 S2](../operators/specialist/dollkeeper/specter-the-unchained.md)也各自构造完整定义。

| 入口 | 已接入技能 | 生效规则与个体边界 |
| --- | --- | --- |
| `createQuickAttack` | 迅捷打击·γ型 `skcom_quickattack[3]` | 同时增加攻击倍率和攻速加值。[烈夏](../operators/guard/lord/leto.md)自行将学生光环绑定到本次激活。 |
| `createAttackSpeedUp` | 战术咏唱·γ型 `skcom_magic_rage[3]` | [阿米娅](../operators/caster/core-caster/amiya.md)在激活期间增加自身攻速，沿用原攻击。 |
| `createAttackUp` | 攻击力强化·β型、γ型 `skcom_atk_up[2]`、`skcom_atk_up[3]` | 增加自身攻击倍率。[卡达](../operators/caster/mech-accord-caster/click.md)自行切换弹道。 |
| `createHealUp` | 治疗强化·γ型 `skcom_heal_up[3]` | [夜莺](../operators/medic/multi-target-medic/nightingale.md)和[哈洛德](../operators/medic/wandering-medic/harold.md)在激活期间提高攻击力，沿用各自的治疗程序。 |
| `createDefenseUp` | 防御力强化·β型、γ型 `skcom_def_up[2]`、`skcom_def_up[3]` | 增加自身防御倍率，与已有同乘区加成相加。各自的 S2 另行装配。 |

## 行动与输出

通用时钟、攻击释放及取消契约见 [Action](../../architecture/action.md)。完整普通 Action、未封装替代行为与独立技能行动应区分，不能把专属状态藏进普通攻击模板。普通选敌与实际输出分别声明；已锁定目标不默认再次执行完整普通索敌。

| 入口 | 适用与边界 | 主要 L2 |
| --- | --- | --- |
| [timeline.ts](../../../src/content/common/actions/timeline.ts)、[timed.ts](../../../src/content/common/actions/timed.ts) | 时间轴采样/推进及定时 Action 配方：区分 FIXED 与 SCALED，支持显式开始预算、分段触发、尾段、合法终止；定时行动不附带攻击释放、伤害或 Skill 语义。 | [timeline](../../../test/content/actions/timeline.test.js)、[timed](../../../test/content/actions/timed.test.js) |
| [damage.ts](../../../src/content/common/actions/damage.ts) | `dealWithSourceApplied` 在一次 HP 伤害应用期间登记来源后继，按请求与公式结果身份配对。具体效果自行筛选最终伤害类型。 | [克莱门莎侵蚀](../../../test/content/operators/guard/primal-guard/clementia.test.js)、[塔露拉反击自疗](../../../test/content/operators/guard/primal-guard/talulah.test.js) |
| [attack.ts](../../../src/content/common/actions/attack.ts)、[event.ts](../../../src/content/common/actions/event.ts) | 普通及有目标/无目标释放工厂；轮级命中样本、释放/输出时点、面向与攻击时钟重置，事件只报告事实。显式 normalAttack、applyWay、period、hitType、目标准备与输出；目标失效、伤害采样、具体附件和后继由内容处理。OUTPUT 不重复 RELEASE。`roundHit` 读取当前输出轮的命中样本。需要在派生弹生成时重查原行动的场合用 `currentRoundHit`，行动已结束或尚未采样时返回 `null`。 | [attack](../../../test/content/actions/attack.test.js)、[attack-timing](../../../test/content/actions/attack-timing.test.js) |
| [session.ts](../../../src/content/common/actions/session.ts) | 连续攻击首轮使用完整起手，续轮省略 Begin。启动时进入会话，取消或空闲失选时退出。只更新 Action 的 `inSession`，保留其余私有状态；`reset` 不改变冷却。选敌、面向、技能替代和各段时序由调用者组合。适用于[鸿雪普攻](../../research/cases/82-pozemka-typewriter.md)这类连续攻击，依赖外部条件维持循环的[持续施法](../../research/cases/07-action-timing-and-animation.md#7-安洁莉娜与莫斯提马循环外观不等于循环伤害)另行处理。 | [攻击会话](../../../test/content/actions/session.test.js) |
| [operators/common/attack.ts](../../../src/content/operators/common/attack.ts) | `createMeleeAttack` 提供单目标单次输出的近战攻击，定制起手或时序可单独使用 [meleeOutput](../../../src/content/common/actions/melee.ts)。`strikeTargets` 按既定名单逐笔进行物理近战输出，共用轮级命中，每笔重读攻击力和接收资格，执行中断后停止。`normalMeleeSlot` 提供无私有数据的近战普攻槽，`hasMeleeTarget` 按当前有效范围及阻挡关系检查目标。阻挡优先后按宿主 `resolveRange` 有效几何补选，显式物理／法术／真实伤害类型及各自行动时序、ID，保持轮级命中与输出时实时攻击力。`withFollowUp` 适用于起手时已能确定释放时刻的单段动画。首段随攻击周期缩放，续段从实际释放帧起等待固定 Tick，可选择新释放或仅输出。 | [melee-attack](../../../test/content/operators/melee-attack.test.js) |
| [operators/common/group-attack.ts](../../../src/content/operators/common/group-attack.ts) | `selectByBlockCapacity` 优先保留自身阻挡者，按传入的比较器补足有效容量，至少选一名。`createGroupAttack` 组合容量选敌与物理近战输出。赫德雷的伤前眩晕由其技能独立处理。 | [强攻手](../../../test/content/operators/guard/centurion/centurion.test.js)、[重剑手](../../../test/content/operators/guard/crusher/crusher.test.js) |
| [operators/common/low-hp-healing.ts](../../../src/content/operators/common/low-hp-healing.ts) | GUA-X 和 PHY-X 共用 `lowHpHealing`。每笔治疗输出时读取受者当前 HP 比例，是否包含阈值由各模组指定。 | [守护者](../../../test/content/operators/defender/guardian/guardian.test.js)、[华法琳](../../../test/content/operators/medic/physician/warfarin.test.js) |
| [operators/common/healing.ts](../../../src/content/operators/common/healing.ts) | `createTrackingHeal` 组合普通单目标 HP 追踪治疗。调用者配置选敌、弹道、时序与倍率。`createHealAction` 在发射时保存 ATK，`healOnHit` 在抵达时仅对已注销的来源使用快照，已绑定目标不重查 healFree。需要处理结算结果的技能自行组合弹道和治疗，例如[夏栎 S2](../operators/supporter/abjurer/quercus.md)在 APPLIED 后回复技力。 | [healing-attack](../../../test/content/operators/healing-attack.test.js) |
| [replacement.ts](../../../src/content/common/actions/replacement.ts) | 同一攻击机会的常规强力击：发动成功后固定本轮普通/强化程序与 Activation，准备失败按契约收尾，支付、消耗与取消关联精确轮次。锁定单一目标且不重选的强化攻击可选用 `refundSingleTargetOnLoss`。仅在首段释放前失去该目标、原激活仍有效时强制退还本次完整费用。独立攻击模式不是替代强力击。 | [replacement](../../../test/content/actions/replacement.test.js) |
| [ammo.ts](../../../src/content/common/actions/ammo.ts) | 已知单 RELEASE 的弹药攻击：明确每轮名义消耗、spareable 免耗资格、consumeAt（RELEASE/AFTER_OUTPUT）、checkAt（AFTER_OUTPUT/ACTION_END）；免耗在登记后启动时按本轮采样，消费仍发通知；先记录已消费的待检查事实，正常结束或取消收尾按原 Activation 检查。非通用多释放弹药模板。 | [ammo](../../../test/content/actions/ammo.test.js) |
| [paid-cast.ts](../../../src/content/common/actions/paid-cast.ts) | 仅适用于 1:1 单次已支付施法的互锁：最终启动失败即以显式原因终结原激活，执行结束转交原结果，激活结束只取消绑定同一精确 ActivationRef 的 ACTIVE 执行。prepare 保存传入的精确激活，准备期间不终结或替换它，绑定在执行期间不变；以类型化投影读取实际私有绑定，不依赖攻击轮。同一宿主和精确 Definition 装配是调用前提。多候选回退或自定义失败后继直接组合 Core `actions.start`；选敌、前置、退款、范围、冷却和独立产物寿命均由具体内容负责。 | [paid-cast](../../../test/content/actions/paid-cast.test.js) |
| [startup.ts](../../../src/content/common/actions/startup.ts) | 普通未付费技能开场：同步阻止再次普通攻击并取消现有普通攻击，等待正常结束后提交请求；中断不支付/不施法。具体技能声明 startup、排除自动选择开场 Action；不是一般独立施法。 | [startup](../../../test/content/actions/startup.test.js) |
| [targeting.ts](../../../src/content/common/targeting.ts) | 普通仇恨比较、近战阻挡优先、敌方存在资格。`melee` 与 `hasMelee` 的运动层只限制范围补选，默认地面，调用者可显式加入空中。presentEnemy 不等于普通合法受击者；特殊层、仇恨、排序与目标预算由消费者定义，普通候选可以直接组合 Core 谓词。`retainPrimary` 供施放时重选且需保留存活起手目标的技能使用，落选时替换末位，空名单时直接补入。 | [targeting](../../../test/content/common/targeting.test.js) |

[链式选择与倍率](../../../src/content/common/chain.ts) 提供纯函数 `selectUnvisited`、`selectPreferUnvisited`、`path` 与 `attenuate`。单步择敌由调用者给出候选、比较器及历史；可回访选择先排除末项、优先未访问对象。`path` 按固定访问数构建有序 Ref 路径，免费名额不属于公共路径的职责。`attenuate` 独立生成累计倍率计划，正整数授予重设后续免衰减余量，零不清除余量。一次锁名单的伤疗按计划逐段读取最新战斗状态，失效不补选、不改变后续倍率；实际逐跳弹道在抵达时调用单步选择。免费路径、局部倍率及附件见[链愈师分支](../operators/medic/chain-medic/README.md)。验收：[chain.test.js](../../../test/content/common/chain.test.js)。

## 弹道

逻辑 Projectile ID 取已核实的发射键，来源身份、终结原因及命中上下文遵循 [Projectile](../../architecture/projectile.md)。运输、命中与驻留周期不是同一机制。

| 入口 | 适用与边界 | 主要 L2 |
| --- | --- | --- |
| [motion.ts](../../../src/content/common/projectiles/motion.ts) | 几何步进与可达半径，逐步移动；不自行创建实例/输出。 | [motion](../../../test/content/projectiles/motion.test.js) |
| [tracking.ts](../../../src/content/common/projectiles/tracking.ts) | move/advance 用目标当前位置或最后记忆位置推进，自定义起点可自行组合；仍可读取的目标抵达时对齐中心，期满优先。standard 封装可减速、可消除的单体运输及来源/目标 Ref 和调用者快照，完整 onEnd 由消费者决定后继。速度和计时参数互斥。速度型按距离推进，计时型按启动等待与飞行时长追踪，移动倍率同时影响两段计时。 | [arrow](../../../test/content/projectiles/arrow.test.js)、[single-target](../../../test/content/projectiles/single-target.test.js) |
| [single-target.ts](../../../src/content/common/projectiles/single-target.ts) | 锁定原目标的普通命中配方。抵达、到期及普通停止等可补命中仍可接收 HP 的目标，ELIMINATED 不输出。不因源离场重选目标，具体输出采样由调用者决定。[阿米娅 S2](../operators/caster/core-caster/amiya.md)、[安洁莉娜 S2](../operators/supporter/decel-binder/angelina.md)与[老鲤 S3](../operators/specialist/merchant/lee.md)使用计时型。 | [single-target](../../../test/content/projectiles/single-target.test.js) |
| [arrival-pulse.ts](../../../src/content/common/projectiles/arrival-pulse.ts) | 抵达立即首击资格，独立驻留期限与后续周期；期满先于命中，相位保留不补发错过脉冲。移动、命中、输出与占用由具体技能负责；不是逐目标接触冷却或接触光环。 | [arrival-pulse](../../../test/content/projectiles/arrival-pulse.test.js) |

## 效果

[Effect](../../architecture/effect.md#8-aura-的支持边界) 为光环生命周期契约真源。以下是可选的内容程序，不替代标准 Effect 或共享竞争身份。

| 入口 | 适用与边界 | 主要 L2 |
| --- | --- | --- |
| [aura.ts](../../../src/content/common/aura.ts) · entryAura | 生效/单位入场采样资格，记录并清理每个精确子 Ref。构造时与接触光环同样只接受无组或 DEFAULT 组的独立子项。只有子项因 CLEARED 结束才安排下 Tick 重新校验；普通净化、期限经过与其他结束不自动补装。 | [aura](../../../test/content/common/aura.test.js) |
| 同上 · contactAura | 每次启用立即采样接触，默认逐 Tick 复查。可通过 `ContactSampling` 指定世界时钟上的首次复查延迟及后续间隔。资格未成立可重试，成立后不因普通拒装/结束或资格变化重建，离开接触/父停用时精确清理；CLEARED 清除记录、下一次接触采样自然重连。子项自身处理动态贡献、后继和独立残留，不强行复用为任意弹道场。 | [aura](../../../test/content/common/aura.test.js) |
| [effects/directional-push.ts](../../../src/content/common/effects/directional-push.ts) | [温蒂及蓄水炮](../operators/specialist/push-stroker/weedy.md)与野鬃共用的定向推力。命中时按施力者当前朝向判断，距离大于 0.25 格且位于正前方 90° 扇区内时沿朝向推，否则沿径向推且力度减两级。 | [野鬃](../../../test/content/operators/vanguard/charger/wild-mane.test.js) |
| [effects/distance.ts](../../../src/content/common/effects/distance.ts) | [歌蕾蒂娅](../operators/specialist/hookmaster/gladiia.md)与[温蒂](../operators/specialist/push-stroker/weedy.md)按两 Tick 的位移采样并在结束时补算末段。单段超过四格仅更新基线。公式忽略来源，输出保留实际来源。各自决定触发资格、期限和[续期分组](../../architecture/gaps.md#23-移动创伤的跨干员续期)。 | [距离伤害](../../../test/content/common/distance.test.js) |
| [effects/poison.ts](../../../src/content/common/effects/poison.ts) | 内容给出实际 ID、威力和期限。同 ID 按目标 EXTEND，保留首次威力、计时进度及来源。命中当帧不计时，此后每累计 30 个 ACTIVE Tick 结算一次法术孤立 BUFF 伤害（applyWay:NONE、attackHit:null、普通来源为空、保留击杀归属）。停用暂停周期，绝对期限继续。重施刷新快照、动态标签或来源公式不同的 DOT 不直接套用。 | [poison](../../../test/content/common/poison.test.js) |
| [effects/tremble.ts](../../../src/content/common/effects/tremble.ts) | 施加战栗，成功生效时打断当前被阻挡目标的接战攻击。后续禁攻由标准战栗负责。首击记录、闪避后继和持续时间由具体来源提供。 | [折桠](../../../test/content/operators/defender/juggernaut/branch.test.js) |
| [effects/hp-loss.ts](../../../src/content/common/effects/hp-loss.ts) | `periodicMaxHpLoss` 每跳读取受者当前生命上限，`periodicFixedHpLoss` 采用固定数值。两者等首个周期后直接结算可致死的 HP 流失，不授予受击技力。来源、期限和竞争关系由宿主效果决定。 | [华法琳](../../../test/content/operators/medic/physician/warfarin.test.js)、[夜莺](../../../test/content/operators/medic/multi-target-medic/nightingale.test.js) |
| [effects/injury.ts](../../../src/content/common/effects/injury.ts) | `fromDamage` 以来源 HP Applied 的正接收量折算元素损伤，排除流失，保留过量值。调用者指定元素类型、固定比例、攻击类别及额外伤害筛选。 | [本源术师](../../../test/content/operators/caster/primal-caster/primal-caster.test.js)、[棘刺](../../../test/content/operators/guard/lord/thorns.test.js)、[缪尔赛思](../../../test/content/operators/vanguard/tactician/muelsyse.test.js) |
| [effects/platform.ts](../../../src/content/common/effects/platform.ts) | `keepPlatform` 在同步离场操作期间标记具体平台与离场者，`excludesDeparture` 判断本次配对是否豁免消耗。当前接收端仅有平台测试桩，实际平台装置尚未接入。 | [贝洛内](../../../test/content/operators/guard/fighter/bellone.test.js)、[乌尔比安](../../../test/content/operators/guard/crusher/ulpianus.test.js) |
| [effects/steal.ts](../../../src/content/common/effects/steal.ts) | 攻击、防御、攻速、生命上限按固定量累加。各目标独立封顶并参加对应标准偷取组竞争。来源总收益另行封顶，目标退场不回扣，缺少对应属性的目标仅跳过减益。调用者选择触发资格、生命周期及主动清理时点。 | [隐德来希](../../../test/content/operators/guard/reaper/entelechia.test.js)、[薇薇安娜](../../../test/content/operators/guard/arts-fighter/viviana.test.js)、[伺夜](../../../test/content/operators/vanguard/tactician/vigil.test.js)、[缪尔赛思](../../../test/content/operators/vanguard/tactician/muelsyse.test.js) |
