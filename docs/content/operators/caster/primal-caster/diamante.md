# 折光

## 支持范围

- 本源术师 `char_499_kaitou`：S1／S2、天赋及 PRI-X（`uniequip_002_kaitou`）三阶段，数值随固定原表。分支共用普通法术攻击、按主伤害附加损伤及 PRI-X。
- 验收：[本源术师测试](../../../../../packages/battle/test/content/operators/caster/primal-caster/primal-caster.test.js)、[折光测试](../../../../../packages/battle/test/content/operators/caster/primal-caster/diamante.test.js)。

## 关键机制与依据

- **天赋**：攻击范围内存在至少一个凋亡爆发中的敌方单位时提供攻击力加算乘区，不逐敌人叠加，不要求目标可被普通攻击选中；模组升级使用原表的天赋参数。原生 `kaitou_t_1[check_ep]` 在挂接开始与 EP 爆发通知建立非叠加增攻，爆发结束／挂接结束移除。
- **S1**：弹道命中时，若来源技能仍生效且目标已经处于凋亡爆发，先独立输出元素 HP 伤害，再结算当前攻击力的法术主伤害；来源伤害后 Hook 用接收后的法术伤害工作值乘比例造成凋亡 EP（不是攻击力或 HP 截断差）。本击触发爆发不会回溯产生本击的前置元素 HP 伤害。依据 `kaitou_s_1[ep_damage]`、`ep_damage_based_on_damage_value`、[Case 27](../../../../research/cases/27-attack-additions-and-damage-events.md)。
- **S2**：提升攻速，一轮锁定至多两个地面或空中敌人，分别发射追踪弹道；额外元素 HP 伤害沿用 S1 的前置判断，不自带 EP 损伤。依据 S2 Mode 选择器 `_maxNum=2`、`kaitou_s_2[ep_damage]`。
- **PRI-X（共享）**：目标在任一元素的爆发恢复期时，在 HP Damage 输出阶段乘原表伤害倍率，物法、真实及元素 HP 伤害均适用，不按本干员造成的损伤类型筛选。依据 `kaitou_e_002_tr[dmg_up]`／`christ_e_002_tr[dmg_up]` 的 `ON_OUTPUT_DAMAGE`、`IsTargetInEPBreakRecovery`（不筛类型）及 `DamageScale`（不筛伤害类型、途径）。普通攻击仅造成法术伤害，不虚设额外 EP。社区资料见 [PRTS](https://prts.wiki/w/折光)。

## 取舍与未核实项

- 本机默认 `charpack/char_499_kaitou.9f416e.ab` 中 Default／S1／S2 攻击组件分别为 PathID `-6474141430907349011`、`-3068943523965315091`、`1990044019495458797`，timeMode 0、waitAttackEvent、无前置延迟、maxAnimScale=1；`chararts/char_499_kaitou.ab` 默认双向 Mapper PathID `3787824682803324582` 的 Attack／Skill_Loop 原速为 1、均 48F，OnAttack 分别为 18F／15F。按 [Case 07](../../../../research/cases/07-action-timing-and-animation.md) 的缩放及占用计算。技能 Prefab 均使用 `switch_mode_restart_fsm` 且无未支付开场，切换取消旧攻击并清目的行动冷却。
- `[uc]projectiles.c4ef20.ab` 三种逻辑弹道单次命中、跟踪目标、速度 10、寿命 10 秒、来源失效不停止；使用当前攻击力、来源消失时回退发射快照，空中挂点不进入二维模型，附加伤害要求技能仍生效。
- 天赋采用项目的当前范围存在性查询政策，仅刷新资格的原生 0.2 秒挂接扫描间隔不复刻；直接读取唯一爆发恢复控制器，普通隐匿／迷彩不排除范围存在性。上述结论来自静态资料及已确认的共用机制，未验证特殊玩法／有效热更新。
