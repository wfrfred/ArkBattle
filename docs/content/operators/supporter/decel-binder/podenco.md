# 波登可

## 支持范围

- `char_258_podego`：普攻、减速师特性、园丁、S1、S2 及 DEC-X（`uniequip_002_podego`）全部模组等级。养成与解锁随原表。
- [PRTS 波登可](https://prts.wiki/w/波登可)，`character_table.json`、`skill_table.json`、`battle_equip_table.json`。

## 关键机制与依据

- 普攻为远程法术伤害，命中附着0.8秒停顿；特性模板是常规敌方范围攻击附着，不作用于治疗对象。`charpack/char_258_podego.ab` 的 PassiveAttachmentAbility `5173244131797900335`。S1 开启时取消旧模式，普攻替换为治疗行为（RangedHeal `-2535642815847916497`），以当前范围内可治疗的友方最低HP比例为优先，含自身。动画普通 Attack 30 tick／12 tick释放，Skill 33 tick／21 tick释放；普通、治疗弹道逻辑速度10、5。
- 园丁为 GlobalAuraAbility（`-6827883799533183953`），模组二／三级替换版 PathID `-6405173399186364280`／`-2650636614267682073`。同阵营、普通 SUPPORTER 职业掩码16、默认目标类别、包含自身、非额外职业；加攻和模组攻速用独立属性贡献。其 `forceTick=0`、`clearBuffsWhenDisappear=0`，与 [艾雅法拉普通炎息](../../../../research/evidence/eyjafjalla-20261129/talents/README.md) 同一类原生 Aura：扫描已在场和后出生合格单位，不因后续暂时消失或禁选周期复验；来源离场清除。
- DEC-X 一级起的 `podego_e_trait` 持续 Buff 原生每0.2秒轮询一次（首次等待一个间隔），[uc]equips.ab 模组隐藏天赋的 PassiveBuffAbility PathID `2798689793903803462`（一级）、`-5432724428022005839`（二级）、`575653726412337534`（三级），黑板 `range_id=y-2`。它用 `CheckHasEnemyInRange` 检查敌人，条件满足则加自然回复速度0.2/秒，失败则清除；原表中该范围正好是所有精英等级的攻击范围。二／三级另升级园丁攻速 +3／+5。项目在每个 Effect Tick 判定当前资格，不复刻原生查询节流及首次等待。
- DEC-X 由 `decel-binder/module.ts` 实现，按独立黑板 `range_id` 解析固定格子区域。与烈夏 LOR-Y 共用 `presentEnemy` 资格并分别组合根格查询：统计在场、敌方阵营且为 Enemy 类的存活单位，不因隐匿、迷彩或攻击目标类别而排除，也不检查碰撞体。原生格子判定不检查消失标志，项目明确排除逻辑不在场的敌人。依据 [CheckHasEnemyInRange 补核](../../../../research/evidence/enemy-in-range-20261206/README.md)。普通攻击、S1 治疗与 S2 施法选敌共用宿主当前 Range，不因当前攻击范围变化改写 DEC-X 判定范围。
- S1 治疗模式由 `s1.ts` 构造，S2 的施法与弹道／孢子区域归 `s2/index.ts`、`s2/spores.ts`。
- S2 为独立瞬发施法行动，需在正常攻击范围内存在可选敌人，前摇中丢失目标仍向输入位置发射（`[uc]skills.ab` 的 RangedAttack `-7387719100447463912`，`_emitToInputPosWhenTargetIsInvalid=1`），不是改变整段普攻或本地持续技能。Skill 动画33 tick／21 tick释放，受原有攻击速度动画缩放规则。施法频率仅由技能发动资格及执行占位限制，不额外等待普攻冷却周期；完成施法后恢复技力回复资格，若外源充能至所需技力，可立即再次施法。弹道飞行速度10，达到目标位置后固定中心、半径0.9，持续5～6秒。
- S2 在范围内按当前候选检测（地／空、DEFAULT、忽略迷彩但非隐匿），每个目标首次进入即时结算并独立间隔1秒，连续停留共5～6段。原生 `projectile_chr_podego_s2` 的 MultiHitBehaviour `_hitAfterReached=1`、`_ignoreCamouflage=1`；SimpleProjectile PathID `4070806667917104369`，`_keepAlreadyHitTime=1`、`_detachBuffsWhenTargetLeave=1`、`_detachAllBuffsWhenStopped=1`、不随来源管理。伤害类型为 BUFF／RANGED／ARTS（`_attackType=4`，见 [Case 38](../../../../research/cases/38-damage-classification-and-permissions.md)），同时持续施加停顿和沉默；离开范围或者弹道结束解除。投射物在来源退场后仍存在，保留候选选择所需来源身份样本和发射攻击力缓存；伤害在来源仍可读取时使用当前攻击力，离场后回退至发射攻击力。

## 取舍与未核实项

- 控制效果使用 Core 停顿与沉默；短暂离开后立即重新接触可以恢复范围控制，但仍保留本目标上次命中的1秒伤害间隔。这是依据区域描述及两个独立的投射物配置参数选取的离散模型，未另外反编译短于1秒的往返接触分支。
- 模组范围存在性使用项目根格查询，不表示原生多根格敌人；弹道飞行与动画采用项目既有二维及30 Hz时序。
- [内容回归测试](../../../../../test/content/operators/supporter/decel-binder/podenco.test.js)。
