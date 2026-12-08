# 镜匠

## 支持范围

- 本源铁卫 `char_4169_caledo`：S1／S2、天赋及 PRP-X（`uniequip_002_caledo`）三阶段，养成随固定原表；普通攻击与元素爆发沿用共享机制。
- 验收：[镜匠测试](../../../../../test/content/operators/defender/primal-protector/caleido.test.js)。

## 关键机制与依据

- **S1·强化攻击**：受击回复，在攻击机会有目标时发动；附加狂躁损伤按当次当前攻击力计算，先于主物理伤害，且不乘主伤害倍率。S2 的附伤沿用同一机制；两种强化攻击均按当前有效阻挡容量（至少一）取目标，阻挡优先、范围补足。依据 `caledo_s_1[damage]`／`caledo_s_2[damage]` 与[实际绑定](../../../../research/evidence/anger-20261116/content.json)、[目标选择研究](../../../../research/cases/33-targeting-and-targetable-pipeline.md)。
- **S2·转伤与双爆发**：未取消的正值物法伤害在 Receiving 阶段以当前工作量 D×15% 转出自身狂躁 EP，再将 HP 工作量乘以 0.7；FIXED 不修改 HP 工作量但仍可转换，LOSS 和 Adjustment 不参与。先前取消不转化，后续取消不回滚，恢复拒收也不阻止减伤。灼燃／侵蚀启动伤害可同步重入触发狂躁爆发，两个根独立存续，唯一恢复控制器保留内层类型、采用外层时间预算，五型 EP 归零。依据[案例25](../../../../research/cases/25-elemental-burst-recovery-timing.md#13-镜匠-s2-的爆发同步重入与唯一恢复控制器2026-12-04)与[转伤绑定](../../../../research/evidence/caledo-s2-damage-talent-20261204/README.md)。
- **天赋·工匠的素养**：按实际唯一恢复控制器的类型提供最大生命比例自然回复，狂躁与其他类型倍率不同，恢复结束立即清除，不因狂躁输出仍存继续回复。模组升级另提高最大生命。依据[恢复控制器与天赋](../../../../research/cases/25-elemental-burst-recovery-timing.md)。
- **PRP-X·自身转伤**：本源铁卫共享模组按实际自身阻挡关系放大元素输出；S2 转出的自身狂躁亦适用，不要求输出目标就是被阻挡者。依据 `ep_damage_scale`、`equip_ep_damage_scale[block]` 及 [PRTS](https://prts.wiki/w/镜匠#技能)。

## 取舍与未核实项

- S1 延续本轮攻击阻回、不返还已支付 SP；S2 切换攻击形态，起手等待后进入强化输出，结束切回普攻；攻力和 MaxHP 增益与同类贡献加算，沿用标准 MaxHP 比例调整和项目 30 Hz 行动时序。所用动画绑定见[原配置定位](../../../../research/evidence/operator-memo-bindings-20261208/caleido.md)。
- 当前恢复天赋采用静态原生绑定的唯一恢复周期，而非轮询独立爆发根；已归档证据限普通静态路径，特化 GameMode 及有效热修未全面核实。
- 原生 S2 的 15 Tick 开场先于实际 Cast；ATK／MaxHP 和伤害转化从施放成功后生效，支付和完整有效期亦在此边界。当前实现仅延迟攻击、提前施加增益及支付，待 SKILL-01 处理。 见[开场补核](../../../../research/evidence/skill-begin-20261208/README.md)。
