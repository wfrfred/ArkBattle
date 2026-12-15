# 幽灵鲨

## 支持范围

- `char_143_ghost`，群攻近卫；普通战斗 E0–E2、各合法养成组合、两技能、CEN-X（`uniequip_002_ghost`）全部阶段；不含卫戍专用政策。S1 及原天赋为常规属性增益（攻击、MaxHP、百分比自然回复），共享攻击及 X1 的阻挡对象倍率由群攻近卫分支承担。
- 验收：[幽灵鲨测试](../../../../../packages/battle/test/content/operators/guard/centurion/specter.test.js)、[群攻近卫分支](../../../../../packages/battle/test/content/operators/guard/centurion/centurion.test.js)。

## 关键机制与依据

- **生命上限与自然回复**：解锁后由 [Card 初始化](../../../../architecture/deployment.md)一并写入 MaxHP 和按最大生命计算的自然回复比例。场下采样与正式部署均生效，无卡创建不附带这两项。深海猎人伤害光环仍在入场时安装。
- **S2 标准不死**：`skchr_ghost_2` 原生施加 UNDEADABLE，项目安装标准 `undead`（随本轮激活结束、非耐久）。致命伤害、流失及负向调整保留至少 1 HP，并非取消伤害；若存在负生命容量也保留余量。技能结束撤销不死并安置标准眩晕 10 秒，之后可死亡。依据 [Case 19](../../../../research/cases/19-effect-selection-and-immunity.md)、[特殊生命](../../../../research/cases/11-damage-apply-and-hp-application.md) 与 [Vitality](../../../../architecture/vitality.md) HP 提交干预。
- **CEN-X 天赋升级**：X2/3 在场期间向同阵营、含 `abyssal` GroupTag 的单位提供伤害输出倍率（原生深海猎人干员）；不将 LOSS 当作伤害输出，晚入场者适用，来源离场清除。依据 `uniequip_002_ghost` 与 [PRTS·幽灵鲨](https://prts.wiki/w/幽灵鲨)。

## 取舍与未核实项

- 普攻选敌按当前有效阻挡数（至少 1），自身阻挡优先、其他按出现顺序；X1 逐目标判定是否正在阻挡或被阻挡，不要求被自身阻挡。二者为分支规则，非个人天赋。普通攻击依据[组件归档](../../../../research/evidence/unit-audit-20261110/control-terrain/components.json)，本地 Spine `chars.char_143_ghost.spine` 的 Attack/Attack_Down 30F、OnAttack 13F。
