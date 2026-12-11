# 链愈师（Chain Medic）

## 分支特性与一级模组

- 基础（`chainhealer`）：单次治疗从主目标接续至其他友军，普通链最多三名，后续每跳乘以0.75（已实现；`char_4071_peper`、`char_4224_turdus` 的 `attack@chain.max_target` / `attack@chain.atk_scale`）。
- **XAH-X**：仅将逐跳倍率改为0.85；莎草、明椒、Mon3tr 由隐藏天赋 `10_root` 提供参数，乌啾另有 `chain.*` trait 数据。已实现莎草、乌啾的各自解析与同一链配方（`uniequip_002_papyrs` / `uniequip_002_turdus`）；未接入角色的实际技能绑定另核。普通一级无其他类别。

## 共享程序与边界

- [targeting.ts](../../../../../src/content/operators/medic/chain-medic/targeting.ts)：普通首选为自身 Range 内可受疗的缺血 DEFAULT 地面身份友军（非部署格类型），按血比、普通仇恨排序；落点和接续候选可含满血、空中身份，不含禁疗。
- [action.ts](../../../../../src/content/operators/medic/chain-medic/action.ts) 的 `behavior` / `output` 组合首选、朝向、行动时序和发射；[projectile.ts](../../../../../src/content/operators/medic/chain-medic/projectile.ts) 的 `launcher` 追踪首目标，抵达后从落点格选主目标，每跳从上一目标的3×3格按血比、最新入场选择下一目标；超时或显式结束仅保底首指向目标，拦截不输出。
- [公共链式配方](../../../common/README.md) 提供去重选择、普通路径与倍率计划。免费目标及付费预算由链愈师分支维护：选中免费目标不花名额，付费预算用尽即止；免衰减次数独立显式配置（乌啾一次，Mon3tr X3 两次），不把后续普通目标也标免费。弹道负责落点重选、真实接收资格、治疗及附件。名单锁定后逐笔接续，失效不回填；按项目治疗政策，禁疗标记只限制新选目标及附件准入，不拒绝已绑定目标的直接 Healing（含保底首指向目标）。分支的 `recipientMultiplier` 只影响本段，不传至后续段；附件先于治疗，同时得到发射时来源快照与当前可用来源（可能为空），攻击力当前可读则实时采样，否则使用发射快照。
- 技能链目标预算、通常首选的替代策略、免费段、当段倍率及附件是已知独立变化轴；个体天赋与行动时序仍归本人。免费段末位及重复同名角色资格待证，当前按自身 Ref、付费预算用尽即止，见 [Case 26](../../../../research/cases/26-arcane-circle-chain-silence.md) 及[链式索敌证据](../../../../research/evidence/chain-targeting-20261208/README.md)。

## 已接入干员

- [莎草](papyrus.md) · [乌啾](ukusik.md)

## 分支验收

- L3 [链愈师](../../../../../test/content/operators/medic/chain-medic/chain-medic.test.js)：落点重选、满血空中身份目标跳板、禁疗选择与锁定后接收资格；[公共单链](../../../../../test/content/common/chain.test.js) 验收通用计划，个体模组及附件等由对应干员测试覆盖。
