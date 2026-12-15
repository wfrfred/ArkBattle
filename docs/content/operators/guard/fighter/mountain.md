# 山（Mountain）

## 支持范围

- `char_264_f12yin`，斗士。支持普通攻击、两项天赋、S1～S3 各等级、无模组及 `uniequip_002_f12yin`（Y）和 `uniequip_003_f12yin`（X）的全部阶段。养成、潜能和各阶替换取自当前原表。
- [山 L4](../../../../../packages/battle/test/content/operators/guard/fighter/mountain.test.js) 验收多目标重拳、切换架势、两击推力及闪避后战栗。一级模组见[斗士备忘](README.md)。

## 关键机制与依据

- **巨力重拳**在攻击轮开始时抽样，多目标、多段共用当轮倍率。命中前施加持续 3 秒的专属 ATK 最终减益，同组取最强，与普通虚弱独立。Y2／3 替换概率和倍率，潜能按对应候选解析。见 [Case 10](../../../../research/cases/10-weak-damage-and-critical.md) 和 [Case 64](../../../../research/cases/64-fighter-threshold-and-bellone.md)。
- **强壮肉体**通过 [Card 初始化](../../../../architecture/deployment.md#初始化快照)提供普通乘区防御，场下读取和正式部署均包含。独立物闪与闪避后继只在入场时登记。X2／3 提升这两项并在成功闪避后标记下一轮，当前轮不追补，多次成功不累加时长。合格目标调用[战栗施加及接战中断](../../../../../packages/battle/src/content/common/effects/tremble.ts)。见 [Holder](../../../../research/evidence/fighter-20261211/holder.json)。
- **左勾扫拳**（`skchr_f12yin_1`）按攻击机会自动发动，替代普通轮，至多两名目标各一次伤害。普攻原长 12 帧、第 5 帧释放，强化轮 23 帧、第 4 帧释放。
- **横扫架势**（`skchr_f12yin_2`）两次切换分别消耗 SP。开启后本格攻击，先列自身阻挡者，再按有效阻挡容量补选，至少一人。攻击力取普通乘区，防御取最终乘区，按最大生命百分比自然回复。切出撤销对应贡献并恢复范围。见 [Case 64 的容量实验](../../../../research/cases/64-fighter-threshold-and-bellone.md)。
- **震地碎岩击**（`skchr_f12yin_3`）有 5 帧开场。开启后提高攻击力、延长基础间隔、替换重拳概率。本格及四邻两击，按第 9、14 帧释放，第二击才对仍有效的目标按相对方向推击。见 [MultiMeleeAttack 配置](../../../../research/evidence/fighter-20261211/prefabs.json)。

## 取舍与未核实项

- [技能时序](../../../../architecture/skill.md)依技能根的开场开关。S2 的 ToggleSkill 关闭开场及重启 FSM，切换时中断旧执行并保留攻击时钟；本格循环原长 18 帧，取第 10 帧攻击事件。S3 向上部署按背面 37 帧，其余按正面 38 帧。动画缩放采用项目普通攻击时序。静态证据未覆盖所有临界帧交错。
