# 歌蕾蒂娅 · Gladiia

## 支持范围

普通战斗的全部合法精英、等级、潜能、信赖和三技能等级，支持无模组、HOK-X（`uniequip_002_glady`）与 HOK-Y（`uniequip_003_glady`）各三级。无专属召唤物。[养成与黑板](../../../../research/evidence/b7-hookmaster-20261211/tables.json) · [分支契约](README.md) · [个人验收](../../../../../packages/battle/test/content/operators/specialist/hookmaster/gladiia.test.js)

## 关键机制与依据

- [普通攻击及部署](../../../../research/cases/105-hookmaster-harpoon-and-vortex.md#分支单位与选择)支持高低台。普攻 54 帧，第 17 帧发出速度 10 格/秒的物理追踪弹，可对空。
- [阿戈尔的波涛](../../../../research/evidence/b7-hookmaster-20261211/holder.json)为在场光环，包含自己及禁止普通治疗的友方深海猎人。自然回复按受益者当前生命上限计算。仅减免海怪标签来源的物理、法术伤害，X 二级起放宽到所有敌方来源。离场撤销，与归溟幽灵鲨的编队效果独立。
- [弱肉强食](../../../../research/cases/105-hookmaster-harpoon-and-vortex.md#分支单位与选择)每笔公式按有效重量不超过 3 乘攻击倍率，含潜能和 Y 升级。X 距离法伤走[无源公式与真实输出](../../../../research/cases/105-hookmaster-harpoon-and-vortex.md#x-距离伤实际采样公式来源与归属分离)，不享受该倍率。
- [缺水的大洋裂断、缺水的掌握怒海](../../../../research/cases/105-hookmaster-harpoon-and-vortex.md#普通钩索及远距增强)都先取自身阻挡目标。S1 充能替代攻击补选最远者，直到钩索和收尾完成才恢复技力。S2 开场 15 帧，切换范围、增加基础攻击间隔，优先补选其他已被阻挡者。每轮两枚钩索独立到达，等最后一枚结束才收尾。不可牵引的角色型目标可占用 5 秒。
- [缺水的碎漩狂舞](../../../../research/cases/105-hookmaster-harpoon-and-vortex.md#s3-独立目标地点与接续)须有目标。在原范围选最远者，套索束缚与漩涡同步启动。漩涡保存初始坐标，半径 1.5 格，每 1.5 秒选敌、减速并造成法伤后尝试向心牵引，第七拍仅牵引。初始目标死亡不移动中心。
- 引导 8 秒后向原中心半径 1 格发出捕网。聚拢后再向身前拉动，末段到位可提前停，等待所有网和收尾完成才恢复普攻及技力。Y 在命中时按实际距离调整两段共同使用的弹道力，不增强漩涡。捕网没有额外伤害或晕眩。[绑定](../../../../research/evidence/b7-hookmaster-20261211/prefabs.json) · [动作帧](../../../../research/evidence/b7-hookmaster-20261211/animations.json)

## 取舍与未核实项

- 距离伤按[项目位移采样政策](../../../../architecture/navigation.md#强制位移)独立采样。S2 的 20 帧收尾受弹道结束后至少 1 秒的限制。
- 捕网首段散布上限 0.3 格，采用战斗随机数在圆盘内均匀采样，原生随机分布及抽取次序未核实。弱档半帧期限按项目规则向上取整。
