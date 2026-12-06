# 云迹

## 支持范围

- `char_4165_ctrail`：普攻、特性、低空乱流、S1、S2；原表当前无可选战斗模组。各等级、潜能及信赖由原表解析。
- [PRTS 云迹](https://prts.wiki/w/云迹)，`character_table.json`、`skill_table.json`、`range_table.json`。

## 关键机制与依据

- 普攻为远程物理攻击；巡空者分支共用 `targeting.ts` 的地／空候选和单体选敌规则。BlockedOrAdvancedSelector 优先按自身阻挡关系顺序取目标，之后才在范围内按仇恨补足（参见 [Case 33](../../../../research/cases/33-targeting-and-targetable-pipeline.md)）。S2 使用 ParallelGroupSelector（`charpack/char_4165_ctrail.ab`，PathID `6545768909944732538`），分地面最多2、空中最多3两组，再按 `HATRED_DES_BLOCKED_FIRST` 合并，最多3个。不是空中目标优先、也不是总能打满3个地面目标。
- 技能共用起飞、飞行攻击及降落模式。S1 为部署时一次性被动发动，S2 手动发动；技能开始及结束切换模式，发动时 ATK 加成，S1 另有物理闪避。起飞时保留物理 Layer=GROUND，用 [liftoff](../../../../architecture/effect.md) 切换可阻挡、可被敌方选择的运动规则，降落动画完成才解除。原生 TakeOff 模式的 BuffToOwner 在 ON_CAST_START 安装 `ctrail_tr[fly][core]`，起、落的 BuffToOwner 均在 ON_CAST_END 切换下一段（S2 分别为 PathID `-7453456836876223622`、`-6604343522442855558`）；中断也进入结束回调，见 [Case 08](../../../../research/cases/08-action-eligibility-and-interruption.md) 和 [Case 09](../../../../research/cases/09-skill-mechanisms-and-requirements.md)。模式已被另一阶段替换则旧动作不再推进新模式。
- 原生 `chararts/char_4165_ctrail.ab` 的 Attack、Skill_Loop、Skill_2_Loop 均为39 tick、16 tick释放；前后向相关版本一致。Skill_Begin／Skill_2_Begin 与 Skill_End／Skill_2_End 均为30 tick，配置 `EmptyAnimatedAbility._timeMode=1` 固定时间。使用既有 30 Hz 行动时序；骨骼、高度与视效不进入战斗空间。
- 低空乱流的地面防御百分比和飞行攻击倍率分别为属性贡献与来源伤害计算 Hook，而不是同时增加 ATK、DEF。依据 `buff_template_data.json` 的 `ctrail_t_1`，精一／精二／潜能数值来自原表。弹道命中时来源仍在则取实时攻击属性及倍率，来源退场则按项目普通弹道缓存攻击力结算。
- S2 的 `ctrail_s_2[sluggish]` 校验命中时目标是否飞行，再附着停顿；不是按发射时目标类型锁定附加控制。弹道 `projectile_chr_ctrail`／`projectile_chr_ctrail_s2` 的逻辑移动速度10。

## 取舍与未核实项

- 起飞和降落与持续技能时间分别推进，技能开始到起飞动作启动的同帧顺序采用 Core 基线。起飞／降落不当作普通攻击行为；眩晕中断仍执行模式结束业务。
- `[uc]skills.ab` S1 AppearSkill PathID `-5863615413469446801` 将技能范围 `2-3` 绑定 mode 2 及附加 mode `[1,3,7]`（含起飞／降落）；S2 CastSkill `-9115798634907516187` 将 `3-1` 绑定 mode 5 及附加 mode `[4,6]`。两个降落 BuffToOwner（S1 `4288942502387268474`、S2 `-6604343522442855558`）分别通过 `ctrail_height_ctrl[finish]`、`ctrail_height_ctrl[finish_s2_land]` 的 mode=0 回到基础范围。项目在进入 TAKEOFF 时发布技能 Range，FLIGHT 与 LANDING 保留，完成降落恢复配置基线；不是通过当前能否攻击推断范围。部署预览继续表示基础配置，S1 的部署后被动立即切换。
- 飞行层区分、控制效果及闪避沿用标准 Core，渲染高度、协程与普通动作的亚帧边界不复制。
- [内容回归测试](../../../../../test/content/operators/specialist/skyranger/cloudtrail.test.js)。
