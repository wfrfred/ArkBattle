# 不屈者（Juggernaut）

## 分支特性与一级模组

- **基础（已实现）**：绝食阻止普通友方治疗，不禁止自然回复、明确绕过禁疗的自疗或生命调整。普攻通常是单目标物理近战，容量随精英阶段配置，不必有统一自疗途径。原表 `character_table.char_4130_luton`、`char_311_mudrok`；见 [Case 29](../../../../research/cases/29-hp-and-ep-healing-settlement.md) 的治疗／自然回复边界。
- **UNY-X（已实现）**：伤害结算至接收时，若实际来源正在被自己阻挡，承受伤害乘 0.85；无特定物法类型或攻击途径要求，不是自己阻挡任意敌人即获得减伤。原表 `uniequip_002_mudrok`、`uniequip_002_branch` 的 `damage_scale`；一般伤害与生命流失等分类见 [Case 38](../../../../research/cases/38-damage-classification-and-permissions.md)。
- **UNY-Y（待支持）**：斥罪、泥岩的 Y 以周围八邻格无其他友方干员为条件，ATK 与 DEF 各增加 8%。依据 `uniequip_003_judge`、`uniequip_003_mudrok` 的 `atk`、`def`；实际友方身份、召唤物资格、范围空间判定及刷新时点尚未闭合。

## 共享程序与边界

- [trait.ts](../../../../../src/content/operators/defender/juggernaut/trait.ts) 的 `hooks(blockedDamageScale)` 安装永久标准 `healFree` Effect；倍率非 1 时另安装针对当前阻挡来源的接收 Hook，只改未取消的正值 NORMAL 工作量、排除 LOSS。
- 普通攻击使用[公共单体近战攻击](../../../../../src/content/operators/common/attack.ts)的 `createMeleeAttack`，普通阻挡容量由基础属性配置；各角色的技能攻击模式与自疗／护盾不是绝食的共享实现。泥岩、折桠特殊群攻的容量上限不应推为普通攻击义务。
- [attack.ts](../../../../../src/content/operators/defender/juggernaut/attack.ts) 的 `createGroupAttack(id, timing, compare)` 承载泥岩 S3 和折桠 S2 后续群攻：先取合格的实际阻挡目标，再按各自排序从当前普攻范围补足有效阻挡容量（至少一）。物理近战普通攻击与输出循环共享，保留同一轮命中样本，逐目标读取当前执行、宿主、接收资格与攻击力。泥岩按创建顺序补足，折桠按仇恨补足；技能各自定义拉伸上限和释放时点，不共享开场及技能生命周期。
- Y 的邻格条件与 X 的阻挡关系是不同扩展轴，未来需依实际证据决定属性贡献与刷新规则。

## 已接入干员

- [折桠](branch.md)、[泥岩](mudrock.md)：基础与 UNY-X，泥岩 Y 未接入。

## 分支验收

- [不屈者 L3](../../../../../test/content/operators/defender/juggernaut/trait.test.js)：入场禁普通疗及当前阻挡来源减伤；Y 尚无验收。群攻容量及排序变化由[折桠](../../../../../test/content/operators/defender/juggernaut/branch.test.js)和[泥岩](../../../../../test/content/operators/defender/juggernaut/mudrock.test.js)的实际技能代表场景验收；个体自疗及技能另见单干员验收。
