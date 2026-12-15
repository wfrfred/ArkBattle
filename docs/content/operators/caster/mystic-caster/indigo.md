# 深靛

## 支持范围

- 已接入两个技能、天赋及 `uniequip_002_indigo` 的三个阶段，标准编队装配。秘术师储能上限来自特性 `times`，已存能量与当前蓄能动作分开，切招中断本次动作保留库存；蓄能与攻击共用攻击间隔及冷却余量补偿。
- 验收：[深靛测试](../../../../../packages/battle/test/content/operators/caster/mystic-caster/indigo.test.js)、[秘术师储能](../../../../../packages/battle/test/content/operators/caster/mystic-caster/mystic-caster.test.js)。

## 关键机制与依据

- **天赋·束缚**：天赋解锁后普通选敌排除有效束缚者；按发射攻击形态确定倍率与天赋概率（S2 放大），攻击能量逐弹道独立判定，命中时先尝试施加束缚再伤害。依据 [PRTS 深靛](https://prts.wiki/w/深靛) 及技能黑板。
- **S2·光影迷宫**：父光环只检查范围内束缚目标、不进行概率判定，派生伤害各目标独立周期输出，资格丢失或技能结束删除计时。项目逐 Activation Tick 查资格，新入选目标等待一个伤害周期（0.5 秒）；原生父光环为 0.2 秒间隔且等待首次触发，见 `indigo_s_2[aura]`、`indigo_s_2[damage]` 与 [配置定位](../../../../research/evidence/operator-memo-bindings-20261208/indigo.md)、[父子生命周期](../../../../research/cases/01-buff-installation-and-parent-scope.md)。
- **S1/S2·攻击形态**：S1 切换单位 Range 至 `4-1` 再恢复，普攻、蓄能资格及 S2 光环分别按当前范围查询而不合并资格。两技能攻击及蓄能根动作的空动画键、不等 OnAttack、timeMode=0，前摇 0.4 秒；释放等 min(T, 0.4秒)，根攻击保留普通后摇而非子组件仅 yield 一次。项目启动采样周期并缓存总执行预算，之后攻速变化只影响冷却、不改写本轮等待；30 Hz 半整数取偶、至少一 Tick。依据 [动作时序](../../../../research/cases/07-action-timing-and-animation.md)及[原生取证](../../../../research/evidence/indigo-attack-timing-20261208/README.md)、[具体配置](../../../../research/evidence/operator-memo-bindings-20261208/indigo.md)。

## 取舍与未核实项

- 不复刻父光环的查询节流及首次资格检查等待；保留派生伤害的独立周期和首次等待。弹道读取当前攻击力，来源注销退回发射缓存且伤害来源为 null，束缚仍记录历史 Ref。
- 蓄能复用项目行动释放许可及通知，动作配置已核实，其与原生通用释放监听的对应未核实；回调后重新读取宿主及执行状态。
