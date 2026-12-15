# 吉星

## 支持范围

- `char_4203_kichi`，S1／S2、天赋与 RPR-X（`uniequip_002_kichi`）三个阶段，复用散射手全范围攻击及正前横排倍率。
- 验收：[散射手分支](../../../../../packages/battle/test/content/operators/sniper/spreadshooter/spreadshooter.test.js) · [吉星](../../../../../packages/battle/test/content/operators/sniper/spreadshooter/kichisei.test.js)。

## 关键机制与依据

- **好运连击**：各次实际击倒的敌人按内部 Definition ID 去重，同种敌人不重复叠层；精一上限2、精二3、RPR-X 三级4，潜能与模组数值由原表决定。每层独立加算到最终伤害倍率，位于防御计算之后；本次致死伤害不追溯增益，随后输出使用新层数，退场结束记录。实际 `kichi_t` ON_TARGET_KILLED 检查 EnemyId 黑板及层数，`kichi_t[atk_scale]` ON_OUTPUT_DAMAGE；[PRTS 吉星](https://prts.wiki/w/吉星)。
- **动作与特性**：Default、S1、S2 的实际根攻击配置分别绑定 Attack、Skill_1_Loop、Skill_2_Loop（PathID -7079204325034877700／2215588875750022396／3092502933765889276），timeMode0、maxAnimScale=-1、FROM_OWNER、释放时重选整范围目标；动画 Attack/Skill_1_Loop/Skill_2_Loop 为 70/85/90T，OnAttack 均15T。技能根绑定3T Begin，沿用普通未付费开场，实际激活切换模式及重置攻击时钟。RPR-X 一级使前排倍率变1.6，其余沿用分支。
- **S1**：攻击间隔加0.5s，实际整个攻击输出后叠一层 ATK（上限4），同轮多个目标共享原攻击力、下轮读取新层数，技能结束清层。原表 `kichi_skchr_01[listener]` 的 ON_AFTER_ATTACK／ON_BUFF_FINISH。
- **S2**：攻击间隔加0.7s，攻强按等级；每次技能开始从停顿起，在同一轮的各个命中目标上施加相同控制，轮末依次切束缚、眩晕、停顿。实际 S2 Attack 的 `kichi_skchr_02[debuff]` 读取来源旗标、`kichi_skchr_02[listener]` ON_AFTER_ATTACK 切旗标；结束清状态，独立已施控制保留原期限。

## 取舍与未核实项

- 原生敌方类型身份用当前已接入 Enemy 的 Ranked 身份及 Definition ID 适配，不按显示名称或 Unit Ref 去重。多目标按既有散射手顺序完成伤害，前一目标击倒产生的后续伤害倍率可用于下一目标。
- ON_AFTER_ATTACK 对单释放攻击按完整输出的 afterOutput 表达，未复制来源旗标 Buff FSM。各槽进度保存在当次 Activation，专属 Action 在准备时将绑定的激活 Ref 固定到实际轮次；轮末推进及 S2 附加控制只读取本轮仍为 ACTIVE 的 Activation。控制使用现有标准效果及各自抗性政策。未执行实机验证原生内部同帧事件细序。
