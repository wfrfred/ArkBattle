# 艾雅法拉

## 支持范围

- `char_180_amgoat`：普攻、二重咏唱、点燃、火山、炎息、乱火及 CCR-X（`uniequip_002_amgoat`）／CCR-Y（`uniequip_003_amgoat`）各阶段。
- 验收：[艾雅法拉测试](../../../../../packages/battle/test/content/operators/caster/core-caster/eyjafjalla.test.js)、[CCR-X／Y 共享机制](../../../../../packages/battle/test/content/operators/caster/core-caster/core-caster.test.js)。

## 关键机制与依据

- **S1·二重咏唱**：按本次部署的 Activation 历史区分首次与后续开启，撤退再部署重新从首次开始。见 `s1.ts` 与 [Case 40](../../../../research/cases/40-eyjafjalla.md)。
- **S2·点燃**：攻击机会驱动 AUTO，沿用[攻击替换](../../../../../packages/battle/src/content/common/actions/replacement.ts)的单时钟、充能支付及目标锁定；前摇中获得技力不改变本轮，丢失锁定目标不返还充能或重新选敌。主目标先减抗再结算首段伤害，停止时另有依赖有效来源的主目标伤害；周围候选只承受一段且不减抗。溅射在爆炸时选择当前目标，忽略迷彩但不忽略隐匿；强停仍爆炸，消除不命中。见 `s2/index.ts`、`s2/projectile.ts` 与 [点燃取证](../../../../research/evidence/eyjafjalla-20261129/ignition/README.md)。
- **S3·火山**：独立 Action，模式切换时取消旧模式及重置新模式冷却，启动时缓存攻击周期作为等待；分别随机抽取主目标及发弹名单，必要时用主目标替换名单末位。模式 1 变更单位 Range 为 `x-3` 并在结束时恢复，普通攻击、火山抽样和乱火查询共用当前 Range；点燃溅射则是独立命中区域。见 `s3.ts` 与 [攻击取证](../../../../research/evidence/eyjafjalla-20261129/actions/README.md)。
- **天赋·炎息**：随来源存在，对合格的友方、DEFAULT 类、有 Layer 的基础职业术师（含自身）加攻，检查同阵营禁选、不检查额外职业；普通单人战斗在光环附着与单位入场时采样资格，已获贡献不因后续禁选或暂时消失重验，先前失格的受众也不周期补发，来源离场撤销。多份炎息同组按优先级取值。依据 [炎息取证](../../../../research/evidence/eyjafjalla-20261129/talents/README.md)。
- **CCR-X·炎息升级**：二级起由 `talent.ts:createRosterEffects` 装配编队效果，艾雅法拉无需部署。启用时先监听本账户的 `deck.cardAdded`，再覆盖已有牌。按 Card 的单位定义选取友方基础职业术师（含自身，额外职业不计），通过 `card.unitInitHooks` 在场下采样与正式部署时加攻。采样单位无需来源 Card。普通在场炎息只参与实战，与编队炎息同组取最高加成。依据同上。
- **编队炎息的启停**：停用或结束时移除该来源的新增牌监听、各牌登记及在场加攻，保留其他来源。重新启用覆盖停用期间加入的牌，并按合格 Card 的当前关联补发在场加攻。无卡单位不受编队炎息影响。
- **天赋·乱火**：只在部署时抽取技力；CCR-Y 升级后追加攻速并检查当前范围内具有空间存在性的精英及领袖根格，可取上限，暂时消失不计。Y 命中回技由 CCR-Y 共享机制装配，在来源伤害计算阶段每段独立响应，受 SP 回复资格约束。依据 [天赋取证](../../../../research/evidence/eyjafjalla-20261129/talents/README.md)。

## 取舍与未核实项

- 普攻与技能弹道仍能读取原来源 Ref 时使用当前 ATK，来源注销后退回发射缓存；不缓存固定法穿属性，只有 ACTIVE 来源参与穿透属性求值及来源计算 Hook；点燃仍可溅射但无停止时额外主目标伤害。点燃减抗以发射时 Card Ref（无 Card 时为 Unit Ref）作来源分区，旧弹道跨撤退、再部署保持原分区，是 [Effect 项目简化](../../../../architecture/effect.md#来源分组)，不复刻匿名分组迁移。
- 火山沿用引擎动作取消及模式切换，不复刻所有协程同帧顺序；范围模式绑定依据 `[uc]skills.ab` CastSkill PathID `5643925426478290171` 的 `_rangeIdModeIndex=1`。乱火只判断敌人根格，不支持多部位敌人的部位格。
