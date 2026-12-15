# 奥尔佳

## 支持范围

- 普通近卫教官（`char_4245_alga`）、两技能、精英及潜能天赋、INS-X（`uniequip_002_alga`）全阶段；近战部署及标准返费。
- 教官特性按本次伤害的目标是否由自身阻挡决定攻击力倍率，基础1.2，INS-X各阶段1.3。见[教官共享验收](../../../../../packages/battle/test/content/operators/guard/instructor/instructor.test.js)。
- 验收：[奥尔佳测试](../../../../../packages/battle/test/content/operators/guard/instructor/olga.test.js)。

## 关键机制与依据

- **特性与择敌**：`char_4245_alga.7228c2.ab` Trait 7650263575498269327 安装 `alga_tr`（CheckBlocked(TARGET, 按 BUFF_OWNER) → AtkScaleUp），复用[教官特性](../../../../../packages/battle/src/content/operators/guard/instructor/trait.ts)。Default/S2 实际 Selector Group 743818940356502159 / 1900967512319730319 的 postFilter80 对射程内合格地面目标与自身阻挡目标合并择敌：优先攻击当前 ATK 最高的精英或领袖（自身阻挡范围外也可），没有时沿普通近战阻挡优先及仇恨策略。攻击各段只使用本轮锁定目标。
- **先声夺人**：原表天赋1的 `alga[atk_up].atk`、`alga[check_enemy].atk` 及 `x-4`（周围八格含自身），INS-X高阶提升后者。Default/S2 的实际光环 -187779647288237425 / 1218851450183754383（同 Bundle）按原生 professionMask=639 接触接收八基础职业友军，自身亦可，TOKEN/TRAP 不因额外职业获得加成。接触期间立即及每0.1秒采样来源自身的当前攻击范围，不是受益者范围；范围内默认类别、存活在场的地空精英/领袖即满足额外 ATK（忽略普通禁选），此外自身阻挡精英/领袖也满足。叠加量为基础增幅与条件增幅之和；S2 将两者同步乘以技能倍率。普通天赋接收项按来源独立，S2 接收项允许独立安装；按接触 Ref 清理，不清除其他来源的贡献。
- **S1**（`skchr_alga_1`）：攻击回复，实际攻击机会自动替代同一普通攻击时钟，按 `atk_scale` 对同一目标两次完整物理伤害；两段分别释放而非一次释放后固定间隔附加伤害。实际 Skill1 动作 -6857617340756533553，Skill1 root 1050699949981163215。
- **S2**（`skchr_alga_2`）：手动时间回复持续技能，提高自身 ATK，攻击范围从2-2扩大到3-2，天赋增幅乘 `talent_scale`；无独立开场。Skill2 attack 2289222969962603151 关联 -6085682937033317745，`alga_2[try_add]` 在实际正常物理伤害成功后给存活目标安装2秒停顿父项（`alga_2`，EXTEND 不区分来源）；首次安装同时撤销同来源之前的嘲讽，安装独立2秒嘲讽+1（`alga_2[taunt]`，来源分区）。**旧敌的停顿不随嘲讽转移撤销**，两种效果均可在技能结束后独立到期。使用标准停顿组件，独立嘲讽贡献按精确 Effect 实例移除。
- 数据与机制依据：`character_table.json`、`skill_table.json`、`battle_equip_table.json`、`buff_template_data.json`、以上实际 Bundle Prefab / [PRTS](https://prts.wiki/w/奥尔佳)。

## 取舍与未核实项

- Default/S2 动画长31帧、OnAttack 12帧；S1 长31帧，两个 OnAttack 9 / 16帧（30fps、Mapper speed=1）。缩放范围0.1～1，按项目行动时序采样和占用政策；攻击间隔来自属性而非动画全长。S2 的5帧入退模式动画 mix 不单独阻塞战斗；减速影响原生动画的细节不额外复刻。S2 模式切换取消旧模式执行并清新模式冷却。
- 精英同 ATK 的原生精确先后未确认，使用现有仇恨及稳定 Ref 择敌。S1 特定目标死亡返还 SP 沿[替代攻击政策](../../../../architecture/action.md#8-普通攻击释放-hook-与移动)不额外复刻。天赋模式切换不额外制造一帧断档。
- S2 原生伤害附加组件起止事件的精确动画映射未确认；只在 S2 特殊普通攻击自身成功的物理伤害结算后附加，不扩大到整个技能时间的其他伤害。同目标停顿父项 EXTEND 不重跑安装程序；独立嘲讽子项是否被原生额外续期尚未核实，沿现有 EXTEND 合约仅刷新父项，嘲讽不盲目续期。
