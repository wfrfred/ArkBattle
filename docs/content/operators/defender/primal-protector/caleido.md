# 镜匠

## 支持范围

- 本源铁卫 `char_4169_caledo`，S1／S2、第一天赋、PRP-X `uniequip_002_caledo` 三阶段；养成／潜能／信赖及解锁边界由共享解析器统一校验。数据依据 2026-12-02 镜像提交 `9a71210244df6a1db918b9637a43418c4727a5fd` 对应原表。
- 标准地面干员与独立 Card，初始阻挡容量三；主动技能强化攻击、转伤和恢复天赋沿用 Core 标准元素预设。

## 关键机制与依据

- [PRTS](https://prts.wiki/w/镜匠) 与 [实际绑定](../../../../research/evidence/anger-20261116/content.json)：普攻、S1、S2 Loop 的 BlockedOrAdvancedSelector 均先取自身合格阻挡者，再用范围候选补足；普攻上限一，强化攻击 `limitedMaxTargetNumToBlockedCnt=true`，`allowZeroBlockCntLimit=false`，即按当前阻挡容量取目标、下限一（[案例33](../../../../research/cases/33-targeting-and-targetable-pipeline.md)）。目标在攻击开始取得；S1 仅在有强化攻击目标且攻击时钟就绪时以替代型攻击发动，整个攻击执行期间阻回 SP，前摇失去目标不退款。S1 受击回复。
- 本机默认皮肤 `chararts/char_4169_caledo.ab`（SHA-256 `46c2c1b305d4ed67c775ca30e37332348a7e77f237315761b8a1b7a78f2bb836`）中两个战斗 Spine 3.8.99 TextAsset（PathID `2375969281245765792`、`3140099130928972194`）均为普通、S1、S2 Loop 46F，OnAttack 在 13F，S2 Begin 15F。S2 装配 `switch_mode_restart_fsm`；模式切换取消旧攻击并清攻击冷却，技能开始后等待 15F 才进入强化攻击，结束切回普通攻击。
- `caledo_s_1[damage]`／`caledo_s_2[damage]` 均为攻击主动附加 Buff 的 OnStart 节点，根据**当次当前攻击力**产生狂躁 EP；S1 的物理攻击倍率不乘进 EP，先处理附加损伤再独立处理主物理伤害。S2 攻击力和最大生命的直接乘算贡献分别和其他同类贡献加算；最大生命变化保留当前生命比例。
- [案例25 §13–14](../../../../research/cases/25-elemental-burst-recovery-timing.md#13-镜匠-s2-的爆发同步重入与唯一恢复控制器2026-12-04) 与 [当前绑定](../../../../research/evidence/caledo-s2-damage-talent-20261204/README.md)：S2 在 HP Receiving 按本笔未取消、正值的物法伤害工作量 D 发出新建普通 EP 请求（自身为来源、目标，D×15%），然后将 HP 工作量乘以 0.7；先前减伤会改变基数，先前取消不转换，后续取消不回滚已施加的 EP。恢复中 EP 准入拒收不阻止该次减伤。不能修改已 FIXED 的工作值，但仍检查正值转换资格；LOSS 及直接生命调整不参与。
- 同步灼燃／侵蚀开始伤害可在恢复未建立时触发转伤；只有实际剩余狂躁 EP 被耗尽才重入。内层狂躁先开始恢复，外层的时间预算覆盖其时长，类型仍为狂躁，且最终全型清零。独立狂躁子效果并不随唯一恢复控制器一起结束。
- 工匠的素养监听恢复开始／结束，在启用时亦读取恢复状态；自然回复最大生命比例，狂躁恢复用对应精英／潜能倍率，其他恢复用 2%。恢复结束即撤除贡献，不因独立狂躁输出尚存继续回复。模组阶段二／三额外贡献最大生命比例。
- PRP-X 特性沿原表 `ep_damage_scale` 及 `equip_ep_damage_scale[block]` 模板（ON_OUTPUT_MODIFIER、CheckBlocked 检查 Buff Owner）；实际 EP 输出时有自身阻挡关系才乘 1.15。依 [PRTS](https://prts.wiki/w/镜匠#技能) S2 自身转出的狂躁损伤也适用该加成，并非只提升对所阻挡目标的损伤。

## 取舍与未核实项

- 沿用项目 30Hz 调度、当前标准索敌和接收契约。针对恢复天赋使用实际唯一控制器的类型与开始／结束通知，优先采用案例25的当前静态绑定位证据，而非按 PRTS 的多型存活效果描述轮询所有根。
- 已归档证据针对普通静态 native 路径；特殊保护标志、特化 GameMode 及活跃热修未全面核实。
