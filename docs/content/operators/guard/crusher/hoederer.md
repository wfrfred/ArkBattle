# 赫德雷（Hoederer）

## 支持范围

- `char_4088_hodrer`，重剑手。支持普通战斗全部合法养成、潜能、三技能各等级、无模组及 `uniequip_002_hodrer`（X）、`uniequip_003_hodrer`（Y）各三阶。属性和天赋候选由[当前表解析](../../../../../packages/battle/src/content/operators/guard/crusher/hoederer/parameters.ts)。
- 普攻和技能共用[分支群攻](../../../../../packages/battle/src/content/operators/guard/crusher/attack.ts)，一级模组沿用[分支受疗与阻挡倍率](../../../../../packages/battle/src/content/operators/guard/crusher/module.ts)。[个人 L4](../../../../../packages/battle/test/content/operators/guard/crusher/hoederer.test.js) 验收自疗、双向切换、光环、首次标记、技能附件与两种周期伤害。

## 关键机制与依据

- **及锋而试**从精一开始生效。逐目标在来源公式中查询有效眩晕或束缚，受控取 `atk_scale`，否则取 `atk_scale_2`。S2、S3 在本笔公式前尝试标准眩晕。数据库 `stun` 附件随轮级失手跳过，受方抵挡不回滚已施加的控制。见 [Case 65](../../../../research/cases/65-crusher-hit-healing-and-net.md) 和[同一数据库附件](../../../../research/cases/69-instructor-pallas.md)。
- **Y2/3** 的独立天赋 `10_root` 先于倍率计算。对已被任意人阻挡的存活目标，按来源安装唯一无限标记，安装时施加 1.5／2.5 秒眩晕。免疫或未扣血也消耗首次，断挡不清标记，清除标记可再次触发。父效果结束收回标记，已施加的眩晕有独立期限。见 [Holder 5624、7268–7270](../../../../research/evidence/crusher-20261211/holder.json)。
- **余火之氅**从精二开始按部署朝向覆盖自身及背后一格（`b-1`），友方限地面或空中 DEFAULT。标准庇护取最强。X2/3 另给同范围友方物理输出倍率，独立于庇护竞争。离开范围或来源卸载时撤销。见[光环与验证器](../../../../research/evidence/crusher-20261211/prefabs.json)及 [Holder 7120](../../../../research/evidence/crusher-20261211/holder.json)。
- **S1 重锋不熄**为攻回自动替代，普通轮启动锁定，强化轮按 `BEFORE_SPELL_START` 在释放前依当前容量重选，保留仍存活的输入目标。每轮强化释放按当时最大生命自疗一次，再逐目标结算近战物伤。见 [S1 选择器](../../../../research/evidence/crusher-20261211/prefabs.json)、[Case 33](../../../../research/cases/33-targeting-and-targetable-pipeline.md)及 [Holder 5623](../../../../research/evidence/crusher-20261211/holder.json)。
- **S2 余烬重荷**常驻攻击加成随[部署初始化快照](../../../../architecture/deployment.md#初始化快照)装配。自回手动，两次切换各开场 6 帧并各自付费。强化时基础攻击间隔增加 0.5 秒、阻挡加一、每名目标附 1 秒眩晕。切回保留常驻攻击加成。见 [ToggleSkillWithEndAnimation 与 ExtraAbility0](../../../../research/evidence/crusher-20261211/prefabs.json)。
- **S3 死境硝烟**自回手动，45 帧开场后提高最大生命和攻击，范围前伸一格，持续 70 秒。每次释放按当时最大生命的 5% 自疗一次，每个目标独立判定 25% 眩晕。见[技能绑定与随机判定](../../../../research/evidence/crusher-20261211/README.md)。
- S3 每秒向自身提交 100 点可致死流失，禁止受击回技。输出或接收普通伤害时，对面的非无敌敌人获得本来源唯一灼烧，抵挡也可触发。满一秒起每秒 200 真实伤害，重复触发不刷新，随本次技能父效果结束。灼烧使用无来源、无击杀归属的 BUFF／NONE，允许受击回技，不带攻击轮命中和本人倍率。见 [Holder 5621–5622](../../../../research/evidence/crusher-20261211/holder.json)及 [Case 65](../../../../research/cases/65-crusher-hit-healing-and-net.md)。

## 取舍与未核实项

- 普攻、S1、S3 循环按 21／75 帧，S2 轮换动作均为 23／75 帧。切换沿用普通模式重置规则，S3 结束演出不延长技能期。按[绑定动画](../../../../research/evidence/crusher-20261211/animations.json)和[项目 Tick 政策](../../../../architecture/semantics.md)量化，未实机逐帧复核。
- S1、S3 自疗沿用[普通治疗接收约定](../../../../architecture/resource.md#治疗选择与支持边界)。已指定自身，按实时最大生命和受疗倍率结算，不重查治疗选敌标记 `healFree`。失手、抵挡均不撤销本轮自疗。
