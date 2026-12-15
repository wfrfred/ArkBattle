# 霍尔海雅

## 支持范围

- `char_4027_heyak` 普通战斗，支持合法养成与潜能、三技能各十级、两项天赋及 CCR-X、CCR-Y、ISW-α 各三级，无专属部署物。[中坚术师](README.md) · [装配](../../../../../packages/battle/src/content/operators/caster/core-caster/hoolheyak/unit.ts) · [个人验收](../../../../../packages/battle/test/content/operators/caster/core-caster/hoolheyak.test.js)
- 模组依次为 `uniequip_002_heyak`、`uniequip_003_heyak`、`uniequip_004_heyak`。ISW-α 仅保留面板与二、三级无条件的第一天赋强化。集成战略专属法穿、进终点回技、临时生命、全场强化浮空与传播均不启用。[原表与模式标签](../../../../research/evidence/b5-core-caster-20261211/tables.json)

## 关键机制与依据

- **普攻**在攻击范围内锁定一名地面或空中敌人。普攻和 S1 的动作均为 48 帧，第 12 帧发射速度 12 格/秒的追踪弹。[动作事件](../../../../research/evidence/b5-core-caster-20261211/char_4027_heyak-animation.json) · [能力与弹道](../../../../research/evidence/b5-core-caster-20261211/prefabs.json)
- **第一天赋**在技能浮空之后读取有效空中身份，逐目标施加沉默。来源公式独立检查空中身份并乘攻击倍率，沉默免疫不影响倍率。CCR-X 提供分支固定法穿，二、三级强化倍率和沉默时长。[附件及来源公式](../../../../research/evidence/b5-core-caster-20261211/holder.json)
- **第二天赋**按当前攻击范围和普通选敌资格施加标准失重。仅生命比例严格高于阈值时减一档重量，影响之后浮空的时长采样。CCR-Y 沿用分支回技，二、三级降低失重阈值，并为生命比例严格低于另一阈值的目标附加法术脆弱。三级恰为 50% 时均不生效。[Case 90](../../../../research/cases/90-core-caster-winds-and-spells.md#霍尔海雅)
- **但为求索**自动替代普攻，锁定至多两人，共享一次法术命中。仅发射时剩一个有效目标才给同源标记。命中消费标记后检查浮空免疫，双弹飞行中减员不补标。[发射条件](../../../../research/evidence/b5-core-caster-20261211/prefabs.json) · [标记消费](../../../../research/evidence/b5-core-caster-20261211/holder.json)
- **群星逶迤**的 `CastSkill._playSkillBeginAnim=0`，`ActiveBuffAbility` 等待施法但前摇为零。请求成功即扣技力、切换模式并开始计算持续时间。`ThreePartChannelingAnimation` 的 6 帧起手在激活后阻止选取攻击行动。[技能绑定](../../../../research/evidence/b5-core-caster-20261211/prefabs.json) · [开场与付费](../../../../research/evidence/skill-begin-20261208/README.md)
- **群星逶迤的连发**循环攻击无动画键，前摇取攻击周期与 0.5 秒中的较小值。每轮九发共用法术命中，每次间隔 0.05 秒独立取偶为 2 Tick，每发重新随机选择，可重复。追踪弹等待 0.05 秒后以 11 格/秒飞行。各弹命中时独立掷浮空概率，攻击失误仍可浮空。[分支连发](../../../../../packages/battle/src/content/operators/caster/core-caster/attack.ts) · [逐发附件](../../../../research/evidence/b5-core-caster-20261211/holder.json)
- **博览者的狂语**的 `CastSkill._playSkillBeginAnim=1`，先执行 8 帧未付费的 `Skill_3_Begin`。开场完成后扣技力、扩展范围并直接增加基础攻击间隔。范围内有敌人才启动。以 Tick 计，攻击周期为 T，`Skill_3_Loop` 的缩放 a 为 `clamp(T / 96, 0.1, 1.2)`，缓存预算为 `96 × a`。前摇按 `min(T, 15 × a)` 独立取偶，后摇按预算剩余量取偶。默认周期 90 Tick 时第 14 Tick 释放，忽略第 26 帧的 OnAttack。[Case 07](../../../../research/cases/07-action-timing-and-animation.md) · [显式等待](../../../../research/evidence/indigo-attack-timing-20261208/README.md)
- **风旋**沿部署方向并行发出中、左、右三道风旋，间隔一格。各自判定法术命中，独立随机延迟 0～0.3 秒出生，以每秒一格前进。每道用 1×1 判定框碰撞首个合格目标，先尝试浮空再结算法伤。倍率从出生开始线性增长，飞行 1.771234 秒封顶，寿命 4 秒。[曲线及判定框](../../../../research/evidence/b5-core-caster-20261211/wind-geometry.json) · [Case 90](../../../../research/cases/90-core-caster-winds-and-spells.md#霍尔海雅)

## 取舍与未核实项

- 血线光环按[项目资格刷新约定](../../../../architecture/semantics.md)逐 Tick 复查。风旋出生延迟向上取整到 Tick，出生前不移动、不碰撞、不消耗飞行寿命。按二维判定框处理接触，未模拟 S2 视觉挂点偏移。
- 已发弹道独立于技能和来源存续。命中时读取即时攻击，失源则使用发射攻击样本，保留原命中和附件，不再取来源倍率及法穿。[弹道契约](../../../../architecture/projectile.md) · [静态证据与复跑](../../../../research/evidence/b5-core-caster-20261211/README.md)。未实机核验。
