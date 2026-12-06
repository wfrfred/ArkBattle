# 艾雅法拉

## 支持范围

- `char_180_amgoat`：普攻、二重咏唱、点燃、火山、炎息、乱火及 CCR-X（`uniequip_002_amgoat`）／CCR-Y（`uniequip_003_amgoat`）模组。养成参数随原表解析。
- 原生机制与已归档取证见 [Case 40](../../../../research/cases/40-eyjafjalla.md)。

## 关键机制与依据

- 二重咏唱按本次部署的 Activation 历史区分首次与后续开启；撤退再部署重新从首次开始。见 `chant.ts`。
- 点燃是攻击机会驱动的 AUTO，与普攻共享攻击时钟，同一目标资格；实际启动机会中确认强化目标资格、尝试发动，成功后按对应行为锁定目标。前摇中获得技力不改变本轮；丢失已锁定主目标不返还充能，也不重新选择。技能随本轮 Action 结束，已发射弹道独立存在。见 `ignition.ts`。
- 点燃命中主目标先减抗再结算普通伤害，停止时另有依赖有效来源的主目标伤害；旁边目标仅承受一段且不减抗。溅射在爆炸时选取当前候选，忽略迷彩但不忽略隐匿；强制停止仍可爆炸，消除则不命中。见 [点燃取证](../../../../research/evidence/eyjafjalla-20261129/ignition/README.md) 与 `ignition-projectile.ts`。
- 火山使用独立 Action，开关技能时取消旧模式、清除新模式冷却。启动时缓存攻击周期作为等待时间；分别随机抽取主目标和发弹名单，必要时用主目标替换名单末位。见 [攻击取证](../../../../research/evidence/eyjafjalla-20261129/actions/README.md) 与 `volcano.ts`。
- 火山模式 1 使用原表 `x-3`（`[uc]skills.ab` CastSkill PathID `5643925426478290171` 的 `_rangeIdModeIndex=1`），技能显式改变／恢复单位 Range。普通攻击、火山抽样及乱火的当前模式格子查询共用 Range；点燃溅射仍为独立的命中点区域。
- 普攻和技能弹道在来源仍有效时读当前攻击力，来源失效时回退到发射缓存，不保留固定法穿和来源计算 Hook。点燃此时仍可溅射，但没有停止时的额外主目标伤害。
- 普通炎息随来源存在，并对已有、后进入战场的合格术师施加贡献；CCR-X 二级起改为无来源的编队效果，按干员 Card 归属判断，艾雅法拉不必部署。由 `talent.ts` 的 `createRosterEffects(parameters)` 提供给编队调用者，单独构造预置 Unit 或 Card 不安装它。多份炎息同组贡献按优先级取值。
- 乱火只在部署时抽取技力／攻速，CCR-Y 升级后检查范围内精英及领袖的地格并可取上限；Y 模组命中回技由 `core-caster/module.ts` 装配，挂在来源伤害计算阶段，每段独立响应，仍受回复资格约束。见 [天赋取证](../../../../research/evidence/eyjafjalla-20261129/talents/README.md) 与 `talent.ts`。

## 取舍与未核实项

- 点燃减抗以发射时的 Card Ref（无 Card 时为 Unit Ref）作为来源分区；旧弹道跨撤退、再部署仍保留原分区。该覆盖模型是 [Effect 的项目简化](../../../../architecture/effect.md#来源分组)，不复现原生匿名分组迁移。
- 火山使用引擎的动作取消与切换顺序，不复刻客户端不同协程路径的全部同帧顺序；乱火地格判定仅表示敌人根位置，不支持原生多部位敌人的部位格检查。
- 现有回归用例：[技能、天赋、弹道及参数测试](../../../../../test/content/operators/caster/core-caster/)。
