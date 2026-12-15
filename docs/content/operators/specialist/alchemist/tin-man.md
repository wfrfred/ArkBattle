# 锡人

## 支持范围

- 普攻、S1/S2、普通战斗第二天赋及 ALC-X（`uniequip_002_tinman`）全阶段；普通高台部署、返费。第一天赋是玩法专属招募／负荷配置，不属于普通战斗。
- 分支验收：[炼金师](../../../../../packages/battle/test/content/operators/specialist/alchemist/alchemist.test.js)；个体验收：[锡人](../../../../../packages/battle/test/content/operators/specialist/alchemist/tin-man.test.js)。

## 关键机制与依据

- **炼金单元与 ALC-X**：普通攻击可对空；技能另发射炼金单元，落地后固定位置，接触范围内安装效果。离场后弹体、自身缓存攻击力及附带效果继续有效，直至单元失效；脱离范围停止相应效果。ALC-X 在任意友方炼金单元弹道存在（含飞行）时提供一次自然 SP 恢复速度加成，不按单元数量叠加。依据 [PRTS](https://prts.wiki/w/锡人)、原表隐藏天赋 `10` 与 Prefab `tinman_equip_1_1_p1` 的 ProjectileValidator（验证友方 `projectileType=1`，不限定来源）。
- **S1**：攻击回复，替代同一次实际攻击机会，触发须有范围内地面敌人。单元内地面敌人分别获得独立持续伤害，[标准虚弱](../../../../architecture/effect.md#标准属性效果)跨来源取强，离开单元停止；伤害为缓存攻击力计算的无来源法术 BUFF 伤害（保留原施法者击杀归属），每位接触目标首次 0.9 秒、随后每秒一次，重入重新计时。
- **S2**：手动充能施法，不等待单元结束。优先范围内地面敌人，若无则向正前方范围内最远有效格投掷。多个单元可同时存在；各自缓存攻击力计算敌人独立 DoT 及友方地面单位生命回复速度（不是治疗）。虚弱、接触与来源/分类依据 [Case 38](../../../../research/cases/38-damage-classification-and-permissions.md)、[Case 39](../../../../research/cases/39-death-attribution-and-attribute-ranges.md) 与原表 `tinman_s_1[creator]`、`tinman_s_1[dot]`、`tinman_s_2[buff]`。
- **第二天赋**：仅自身单元接触的地面敌人受伤害修正；原表 `tinman_t_2` 在 ON_TAKE_DAMAGE 只匹配 BUFF，与普通、附加、溅射伤害分开，不新增伤害分类。重叠单元的同名天赋不重复叠加。
- 分支共享程序：[普攻及选敌](../../../../../packages/battle/src/content/operators/specialist/alchemist/attack.ts)、[手动投掷](../../../../../packages/battle/src/content/operators/specialist/alchemist/manual-throw.ts)、[独立接触法伤](../../../../../packages/battle/src/content/operators/specialist/alchemist/dot.ts)；S1 仍为同一次攻击机会的替代行为，虚弱、回复和天赋保留专属实现；[场程序](../../../../../packages/battle/src/content/operators/specialist/alchemist/tin-man/field.ts) 按槽和天赋解锁在装配时选定敌方附件，并仅在 S2 按接触者实际阵营选择敌方 DOT 或友方回复。

## 取舍与未核实项

- 当前客户端 `[uc]projectiles.c4ef20.ab` 中实际逻辑投射物：普攻速度 5、寿命 10 秒；S1/S2 速度 3、默认飞行寿命 100 秒（随实际飞行推进），抵达后用 `projectile_delay_time` 重设剩余时间；两者均固定落点。技能范围分别按原表 `projectile_range`。现有二维 Tick 模型以几何接触扫描表达 AuraHitBehaviour 的抵达后附着、离开撤销（不复刻挂点或 3D 偏移），使用单元作用域清理全部成员。
- 实际 Default RangedAttack 与 S1、S2 HitEnemy／HitTile（`[uc]skills.9ad938.ab`）均 timeMode=0、waitForAttackEvent=true、maxAnimScale=1；现有前后向时间轴原长 45 帧，普攻/Skill/Skill_2 分别于 16/18/17 帧释放。技能子能力 INPUT_POINT + BEFORE_SPELL_START（S2 空目标走 HitTile）；按 [Case 02](../../../../research/cases/02-action-and-projectile-phases.md) 保留已选输入而非释放时重新索敌。释放时按 [Case 18](../../../../research/cases/18-projectile-source-and-target-lifecycles.md) 的弹道创建采样攻击力；按 Case 33 §6.1 的 updateInputPos 规则刷新已选输入位置，输入失效则依据实际 `_emitToInputPosWhenTargetIsInvalid=1` 保留记忆位置。接触周期按每目标独立时钟及 Core 固定阶段处理；不额外复刻肉鸽、自走棋专用随机首周期。
