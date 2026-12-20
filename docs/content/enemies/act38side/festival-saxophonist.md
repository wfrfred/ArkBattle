# 节日爵士乐手

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act38side/festival-saxophonist/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act38side/festival-saxophonist/unit.ts)支持 [`enemy_10034_cnvsax` 等级 0](../../../research/evidence/enemy-e4-a-20261211/tables.json#L850) 的步行配置。卫戍协议 V3_1_1 非教学[隐匿池及特殊队长](../../../research/evidence/enemy-e4-a-20261211/tables.json#L6026)有此入口，随队的宿主士兵和隐形弩手由模式层投放。

## 隐匿和反击

与[业余竞演者](amateur-performer.md)共用 [Holder 1779](../../../research/evidence/enemy-e4-a-20261211/config.json#L20212) 的隐匿和同阵营禁选。受阻关闭，解阻立即恢复。隐匿免疫会在该被动存在期间派生同阵营禁选免疫。[模式检查](../../../../packages/battle/src/content/enemies/mechanics/revealed-mode.ts)按 [Holder 1776](../../../research/evidence/enemy-e4-a-20261211/config.json#L20163) 每 9 Tick 读取实际隐匿，切换时取消旧行动。默认形态不攻击，显形后只对阻挡者物理近战，基础周期 30 Tick，Attack 原长 30 帧，第 18 帧命中，缩放上限 1。游走时的普攻触发器为 NeverTrigger。

## 持续施放

显形时优先选用 [fire](../../../../packages/battle/src/content/enemies/act38side/festival-saxophonist/fire.ts)。初冷 90 Tick，独立冷却 300 Tick，受行动时间速率影响，无 SP 消耗。按 [EnemySkill 启用规则](../../../research/evidence/enemy-skill-semantics-20261110/native/facts.md#L33)及本技能 `_checkParentActive=0`，项目从入场开始计时，隐匿期间禁止施放。[技能选择器](../../../research/evidence/enemy-e4-a-20261211/config.json#L4544)的同侧优先分支需要 `enemy_cnvlap[mark]`，本模式[未见生产者](../../../research/evidence/enemy-e4-a-20261211/README.md#L7)。实际按仇恨锁定半径 2.5 内一个地空普通对手，不生成原活动的环境或律动标记。

Skill_Begin 占 5 帧，再以每秒 10 格发射[锁链](../../../../packages/battle/src/content/enemies/act38side/festival-saxophonist/projectile.ts)。[Lasso](../../../research/evidence/enemy-e4-a-20261211/config.json#L19274)到达时首次命中，每 15 Tick 对原目标造成攻击力 20% 的法伤和 10% 的灼燃损伤。持续期间共用释放命中样本。[次数为 −1](../../../research/cases/111-enemy-pools-ammo-rebirth-and-periodic-damage.md#L15)，不按总段数分摊。目标丢失时按 Skill_End 收尾 5 帧，不换目标。

按 [Holder 1807](../../../research/evidence/enemy-e4-a-20261211/config.json#L20318)，项目把发射作为 318 Tick 控制效果的起点，启动清空技能冷却，间隔 180 Tick 回写冷却，施放结束重新计时。到期、沉默、眩晕、冻结、浮空或切回隐匿形态时中断并移除锁链。失去目标的收尾与到期中断分开处理。精确首末段边界未经实机复验。

[关键回归](../../../../packages/battle/test/content/enemies/act38side/festival-saxophonist.test.js)
