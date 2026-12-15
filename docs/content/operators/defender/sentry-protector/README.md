# 哨戒铁卫（Sentry Protector）

## 分支特性与一级模组

- **基础（已实现）**：常规容量为 3，以远程物理普攻攻击单个地面或空中敌人；自身阻挡目标优先（可在范围外），其余从普通攻击范围内按仇恨取目标。原表 `character_table.char_107_liskam`、`char_4137_udflow` 的容量／range 及深巡实际 Default RangedAttack；不是按距离切近、远两种普通攻击。
- **SPT-X（已实现）**：在当前攻击范围维持对敌方地空普通类别对象的反隐接触；赋予目标隐匿免疫而非移除原异常，兼抑制迷彩，不豁免其它受选限制，离开接触或来源退场清理。原表 `uniequip_002_jesca2`、`uniequip_002_udflow`，隐藏天赋10与 `udflow_e_1`，见 [Case 33 §9](../../../../research/cases/33-targeting-and-targetable-pipeline.md)。
- **SPT-Y（已实现）** 以前向延伸属性给有效攻击范围增加一格。涤火杰西卡普通、S1 与 S3 的常规射击及炮弹使用延伸，S2 按固定 2-5 选敌，盾牌光环和炮弹爆炸半径不变。信仰搅拌机各形态另核。见 [Case 74](../../../../research/cases/74-sentry-shield-facing-and-rush.md)。

## 共享程序与边界

- [targeting.ts](../../../../../packages/battle/src/content/operators/defender/sentry-protector/targeting.ts) 的 `targets` 组合自身阻挡列表、范围资格和可选比较器，返回指定数量的去重受选目标；不扩大普通受选资格，深巡 S2 的特殊排序由技能传入。
- [attack.ts](../../../../../packages/battle/src/content/operators/defender/sentry-protector/attack.ts) 的 `createNormal` 构造普通单目标追踪弹道，输入发射程序和时序。普通射击用 `createShot`，深巡自行组合中毒与 `impact`；在命中时采样当前 ATK、来源不存在时使用发射快照，保留攻击轮命中结果。具体技能的攻击形态和附加机制不归分支工厂。
- [module.ts](../../../../../packages/battle/src/content/operators/defender/sentry-protector/module.ts) 的 `reveal` 提供 X 的入场光环，采用公共接触配方加标准 `invisibleImmunity`；反隐候选不套普通攻击受选门禁。`extendRange` 提供 Y 的范围延伸，X 按当前范围取接触对象，容量直接使用标准配置。

## 已接入干员

- [深巡](underflow.md)：基础与 SPT-X。
- [涤火杰西卡](jessica-the-liberated.md)、[机械师](mechanist.md)。雷蛇、闪击和信仰搅拌机另行接入。

## 分支验收

- [哨戒铁卫 L3](../../../../../packages/battle/test/content/operators/defender/sentry-protector/sentry-protector.test.js) 验收远程普攻优先选择范围外阻挡者，以及 X 对隐匿空中敌人的揭示随技能范围扩展和恢复。Y 的可延伸和固定范围分别见[涤火杰西卡](../../../../../packages/battle/test/content/operators/defender/sentry-protector/jessica-the-liberated.test.js)。
