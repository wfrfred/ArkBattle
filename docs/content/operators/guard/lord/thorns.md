# 棘刺

## 支持范围

- `char_293_thorns`。普通卡、各合法精英阶段与等级、潜能、信赖、三技能全等级、两天赋、X（`uniequip_002_thorns`）与 Δ（`uniequip_003_thorns`）各三阶。无编队效果和专属召唤物。[六表资料](../../../../research/evidence/lord-20261211/tables.json)。
- 验收见[棘刺 L4](../../../../../packages/battle/test/content/operators/guard/lord/thorns.test.js)和[领主 L3](../../../../../packages/battle/test/content/operators/guard/lord/lord.test.js)。

## 关键机制与依据

- **神经腐蚀**。实际接触后先装毒，失手也可附着。基础毒按来源续期，保留首份威力和每秒相位，每跳按目标当时的单位攻击方式选择普通或远程档。固定法伤保留目标公式、接收和有效来源，排除来源公式。来源离场后保留原归属，继续无源跳伤。[Case 68](../../../../research/cases/68-lord-attachments-and-counter.md)。
- **X2/3**。每次命中先装三秒标记，再尝试安装同源唯一计数器。每秒检查任意来源的标记，仍有标记时按本来源层数打一笔，失去标记时终结。基础毒和 X 毒均可由护身尖刺附着。[Holder 339、7090–7092](../../../../research/evidence/lord-20261211/holder.json)。
- **Δ**。各阶均按有效 HP 伤害工作值附加神经损伤。Δ1 保留基础毒。Δ2/3 仅普通 Attack/Combat 附着，跨来源续期保留首份来源、威力与相位。目标处于神经爆发恢复时，每跳按对应档位再乘表中倍率，改为元素 HP 伤害。护身尖刺仍产损伤，不能施加或刷新升级毒。[附件家族及恢复类型](../../../../research/evidence/lord-20261211/README.md)。
- **故土潮声**。普通攻击停止满两秒后按最大生命比例自然恢复，普通攻击重新开始即停止。受击、跳毒与独立反击保留恢复。见 [AdvancedCompoundToggleChecker](../../../../research/evidence/lord-20261211/native.json)。
- **攻击力强化·γ型**。自回手动，仅增加攻击力，保留普通攻击与毒。**护身尖刺**自回手动，增攻防、停普攻、持续视野为空。敌方 NORMAL 伤害进入接收即可触发，即便失手。独立反击按 `3-1` 地空仇恨锁最多四人，冷却内不排队。固定前摇 0.5 秒，全轮共用自己的物理命中，一律 0.8 倍近战。[技能与 Thorn](../../../../research/evidence/lord-20261211/prefabs.json)。
- **至高之术**。攻回手动，范围 `3-3`，保留近战与追踪弹两种途径，取消远攻衰减。本次部署首次发动 30 秒，第二次取 `thorns_s_3[b]` 增益并进入无限，重新部署回到首次。[激活预算](../../../../architecture/skill.md)。

## 取舍与未核实项

- 采用[默认前向绑定](../../../../research/evidence/lord-20261211/animation.json)，普通攻击 36F/15F，至高之术 24F/9F。护身尖刺按独立能力前摇，不使用姿势动画事件。周期毒按项目 30 Hz 同帧顺序检查标记与期限。
- 原生 SANITY 对应项目 NEURAL。损伤采用独立 NONE 分类和 NONE 途径，依据 [EP 构造调用](../../../../research/evidence/caledo-ep-admission-20261204/gate-dispatch.json)与[构造器默认分类](../../../../research/evidence/caledo-ep-admission-20261204/gate-constructor.json)。静态证据未覆盖运行时补丁。
