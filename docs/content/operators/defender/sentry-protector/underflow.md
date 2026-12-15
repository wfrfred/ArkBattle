# 深巡

## 支持范围

- `char_4137_udflow`，哨戒铁卫（SENTRY_PROTECTOR）；两个常规技能、天赋、SPT-X（`uniequip_002_udflow`）全阶段，普通近战部署与返费。
- 分支普通攻击统一使用远程单目标追踪弹道，自身阻挡优先（包含范围外的阻挡对象），其余按普通仇恨从当前范围内地空普通受选目标中补取；不是近／远双攻击模式。
- 验收：[哨戒铁卫与 SPT-X](../../../../../packages/battle/test/content/operators/defender/sentry-protector/sentry-protector.test.js)、[深巡](../../../../../packages/battle/test/content/operators/defender/sentry-protector/underflow.test.js)。

## 关键机制与依据

- **细胞活性抑制剂**：精一解锁，普攻弹道命中及 S2 输出在物理主伤害前附毒。每个目标同名 EXTEND 组，3 秒内每秒结算法术伤害，重复附加刷新剩余时长，保留原周期相位、数值和程序来源。每次脉冲依据宿主原生 `seamonster` FilterTag 使用 `damage_seamonster`（普通威力两倍）而非最终伤害乘区。来源仍在场时使用固定威力的来源伤害（NORMAL／ARTS、NONE，允许受击回复，跳过来源公式 Hook），离场则使用无源结算，原施加者保留为击杀归属。每次脉冲独立于攻击轮命中率。依据原表天赋键 1、`udflow_t_1` 的 PassiveAttachmentAbility 1752180150901365482、FixedValueDamage #100315、[Case 11](../../../../research/cases/11-damage-apply-and-hp-application.md) 与 [Case 39](../../../../research/cases/39-death-attribution-and-attribute-ranges.md)。
- **S1**：原表 `atk`、`def` 限时增益；不改变普通远程攻击模式。
- **S2**：扩大到 3-2（自身及正前 3 格），提高攻击力、攻速，切换为直接多目标物理攻击。释放时重选，先取自身阻挡对象，再按部署朝向的投影距离升序补取范围内地空目标，总数以原表 `attack@max_target` 限制为 3／4；原锁定目标仍存活且不在名单时替换末项，不强制提升至名单首位。每个目标直接获得毒、1 秒停顿及主伤害；主伤害共享本攻击轮的命中结果，并无真实穿透弹。依据 [Case 33](../../../../research/cases/33-targeting-and-targetable-pipeline.md)、MeleeAttack -4152125661971326230／7451759647143254762 的 `_selectTargetTiming=1` 与 `_alwaysIncludeTarget=1`；显示用 UdflowAdvancedSelector 不是实际选敌器。
- **SPT-X**：隐藏天赋10，持续接触当前攻击范围内敌方地空普通类别，候选不受普通受选限制，不要求具备 HP 接收能力。向目标安装标准 `invisibleImmunity`，抑制其隐匿、迷彩（不删除原 Effect、不豁免其他限制），退出接触或施加者退场即清理对应来源。依据 `udflow_equip_1_{1,2,3}_p1` 的 Aura／`udflow_e_1`，以及 [反隐的原生免疫证据](../../../../research/evidence/3c-mechanisms-20261209/README.md)。

## 取舍与未核实项

- 普攻 Default RangedAttack -2377891838402667798 在前置目标已确认时开始，实际 `Attack`（36 原帧，第 6 帧 OnAttack）等待事件，无另一起手；弹道 `projectile_chr_udflow` 10 格/秒、10 秒寿命、锁定追踪且不等待弹道失效完成攻击。普通物理伤害命中采样 ATK，来源不存在时用发射快照；攻击轮命中结果随弹道保留。
- S2 按独立模式切换及清新模式冷却政策，`Skill_2_Begin` / `Skill_Down_2_Begin` 以原动画 5 帧表示发动启动等待，`Skill_2_Loop` / `Skill_Down_2_Loop` 原长 36 帧、OnAttack 第 1 帧，无另一起手。两种攻击的 Mapper speed=1（chararts/char_4137_udflow.ab DefaultSkin Mapper 8901181072683315251），均按攻速周期与开始采样的普通动画缩放范围 0.1～1 处理。[uc]skills.9ad938.ab CastSkill 2799160378773654787 开启动画启用且 Validator 为空，后继 ActiveBuffAbility 2463647597843893507 的 _waitForCasting=0，按[普通技能开场路径](../../../../research/evidence/skill-begin-20261208/README.md)等待 5 Tick 后才发动及开始持续期，不再等待攻击事件。
- 按项目范围命中体相交、逐 Tick 接触与受选政策建模；其他敌人自身因被阻挡关闭其隐匿来源及其恢复时钟不是 SPT-X 的行为。本次无实机运行验证，方向距离等距时沿用项目稳定顺序；原生资料见 [3-C 增量证据](../../../../research/evidence/3c-mechanisms-20261209/README.md) 及 [PRTS 深巡](https://prts.wiki/w/深巡)。
