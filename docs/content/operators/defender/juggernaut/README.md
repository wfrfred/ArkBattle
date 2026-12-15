# 不屈者（Juggernaut）

## 分支特性与一级模组

- **基础（已实现）**：绝食阻止普通友方治疗，不禁止自然回复、明确绕过禁疗的自疗或生命调整。普攻通常是单目标物理近战，容量随精英阶段配置，不必有统一自疗途径。原表 `char_4207_branch`、`char_311_mudrok`、`char_4065_judge`、`char_618_acrbot`；见 [Case 29](../../../../research/cases/29-hp-and-ep-healing-settlement.md) 的治疗／自然回复边界。
- **UNY-X（已实现）**：伤害结算至接收时，若实际来源正在被自己阻挡，承受伤害乘 0.85；无特定物法类型或攻击途径要求，不是自己阻挡任意敌人即获得减伤。原表 `uniequip_002_mudrok`、`uniequip_002_branch` 的 `damage_scale`；一般伤害与生命流失等分类见 [Case 38](../../../../research/cases/38-damage-classification-and-permissions.md)。
- **UNY-Y（已实现）**　斥罪与泥岩的 `uniequip_003_judge`、`uniequip_003_mudrok` 在同格及八邻格无其他同侧八职业干员时增加 8% 攻击和防御。按当前格坐标判断，预置干员也计入，TOKEN 与 TRAP 不计。入场即采样，同侧单位入场、退出和援军原地再生时重算，单纯移动不刷新。宿主开始离场后停止重算。见 [Case 76](../../../../research/cases/76-juggernaut-barrier-and-death-blast.md) 与[职业掩码](../../../../research/cases/36-unit-classification-and-combat-tags.md)。

## 共享程序与边界

- [trait.ts](../../../../../packages/battle/src/content/operators/defender/juggernaut/trait.ts) 的 `hooks(blockedDamageScale)` 安装永久标准 `healFree` Effect；倍率非 1 时另安装针对当前阻挡来源的接收 Hook，只改未取消的正值 NORMAL 工作量、排除 LOSS。
- 普通攻击使用[公共单体近战攻击](../../../../../packages/battle/src/content/operators/common/attack.ts)的 `createMeleeAttack`，普通阻挡容量由基础属性配置；各角色的技能攻击模式与自疗／护盾不是绝食的共享实现。泥岩、折桠特殊群攻的容量上限不应推为普通攻击义务。
- [群攻程序](../../../../../packages/battle/src/content/operators/common/group-attack.ts) 的 `createGroupAttack(id, timing, compare)` 承载泥岩 S3 和折桠 S2 后续群攻：先取合格的实际阻挡目标，再按各自排序从当前普攻范围补足有效阻挡容量（至少一）。物理近战普通攻击与输出循环共享，保留同一轮命中样本，逐目标读取当前执行、宿主、接收资格与攻击力。泥岩按创建顺序补足，折桠按仇恨补足；技能各自定义拉伸上限和释放时点，不共享开场及技能生命周期。
- “暴躁铁皮”常态使用同一群攻程序，技能的敌友选择由[个人技能](../../../../../packages/battle/src/content/operators/defender/juggernaut/rage-ironhide/s1.ts)组织，复用 `strikeTargets` 输出。
- [isolation.ts](../../../../../packages/battle/src/content/operators/defender/juggernaut/isolation.ts) 解析 Y 的攻防贡献，按宿主注册、撤销战场观察。[战术家援军](../../../../../packages/battle/src/content/operators/vanguard/tactician/rally-point.ts)原地恢复时发出独立通知，触发邻格重算。

## 已接入干员

- [折桠](branch.md)、[“暴躁铁皮”](rage-ironhide.md)支持基础与 UNY-X。
- [泥岩](mudrock.md)支持基础与 UNY-X。
- [斥罪](penance.md)支持基础及 UNY-X、UNY-Y 各阶段。

## 分支验收

- [不屈者 L3](../../../../../packages/battle/test/content/operators/defender/juggernaut/trait.test.js)覆盖普通禁疗、当前阻挡来源减伤及 Y 的邻格资格与刷新时点。群攻和个体技能见各干员备忘所列 L4。
