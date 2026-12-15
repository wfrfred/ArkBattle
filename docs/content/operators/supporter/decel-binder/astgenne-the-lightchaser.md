# 溯光星源（Astgenne the Lightchaser）

## 支持范围

`char_1047_halo2`，普通战斗全部合法精英、等级、信赖和潜能，三个技能各 1–10 级。支持无模组、DEC-Y「探索者的收藏」`uniequip_002_halo2`、DEC-X「远方问候」`uniequip_003_halo2` 各三级。[个人验收](../../../../../packages/battle/test/content/operators/supporter/decel-binder/astgenne-the-lightchaser.test.js) · [凝滞师共性](README.md)

## 关键机制与依据

- **数据建模**从精一开始在地空敌人身上监听同源标准停顿的 [started](../../../../architecture/effect.md#同宿主开始通知)。准入拒绝不计，开始后未赢得覆盖仍计。每次攻速 +1，精一／二上限 12／18。DEC-Y 普通停顿延至 1.2 秒，二／三级上限 23／25，三级满层另加 12% 攻击力。[模板 5213](../../../../research/evidence/b6-decel-binder-20261211/holder.json) · [天赋与模组](../../../../research/evidence/b6-decel-binder-20261211/tables.json)
- **能源解析**精二解锁。初次接触要求敌方可选，附着后每 0.1 秒复查同源范围标记。普通与 S3 重叠区域内计时接续，失去标记后清除。脆弱从 10% 起，满 7 秒升至 14%，潜五两档各加 2 个百分点。[Case 96](../../../../research/cases/96-decel-binder-chain-and-link.md#停顿开始与天赋受者)
- **DEC-X** 按当前模式原始格形接触敌人，忽略敌方不可选，自回速度增加 0.2。二／三级将能源解析阈值缩至 6／5 秒，终值升至 18%／19%（潜五 20%／21%）。独立的 x-5 友方干员光环提供标准术法充盈 8%／12%，包括本人。[实际光环与职业筛选](../../../../research/evidence/b6-decel-binder-20261211/prefabs.json)
- **普攻与 S1 星图闪烁**的动作时长／释放帧分别为 57／21、57／17。S1 自回手动，直接切换攻击模式。弹速 15，抵达时按 1.7 格近者优先锁完整三段，先取新目标，用尽后可回访刚刚一人以外的旧目标。A→B→A 三段各附停顿并结算全额法伤。[回访规则](../../../../research/cases/96-decel-binder-chain-and-link.md#一张可以回访的名单)
- **S2 星束引力**攻回自动替代，57／19 帧，主弹优先剩余路径最长者。每支弹在抵达点排除自身主目标，按实际半径 1 格向附近 2 人（专三 3 人）发钩，两圈可重合。主、钩共用攻击轮命中样本，各自附加 3 秒停顿和法伤。钩弹速度 1000，牵引至保存的命中点，连接最长 1 秒。无法牵引仍结算伤害。[两级目标](../../../../research/cases/96-decel-binder-chain-and-link.md#牵引的两级目标) · [碰撞体](../../../../research/evidence/b6-decel-binder-20261211/radii.json)
- **S3 并流连锁**自回手动，付费前开场 8 帧，持续 25 秒，范围 y-4，基础间隔减 0.7 秒，动作 36／12 帧。每 0.1 秒保留合格链接并补至两人，释放时只打本人链接者。[动作](../../../../research/evidence/b6-decel-binder-20261211/animations.json) · [施法与选敌](../../../../research/evidence/b6-decel-binder-20261211/prefabs.json)
- **传导**在接收前读取其他干员或本人等有效来源的未取消法伤，取公式修正后的防抗前 `basis.power` 的 15%–25%。即使原笔随后未扣血，另一链接者的独立一次触发项仍在首个有效 Tick 结算无源法伤，另算术抗、脆弱和受击回复，不递归。[模板 5210／5211 与原生威力](../../../../research/cases/96-decel-binder-chain-and-link.md#链接传导的计算边界)

## 取舍与未核实项

S1 允许同帧回访伤害，依据弹体的零时长历史与原生命中检查推断。S2 按实际碰撞体取半径，忽略表中 `ability_range_radius=2`，锁定的主目标全部失效时退费。S3 无独立移动组件，按 0.517 秒寿命量化为 16 Tick 定时弹。[证据批次](../../../../research/evidence/b6-decel-binder-20261211/README.md)为静态调查，未核实实机与 XLua 热更。
