# 医师（Physician）

## 分支特性与一级模组

医师对应原表 `physician`，项目职业为 `MEDIC / MEDIC`。普通单体[直接治疗](../../../../../packages/battle/src/content/operators/medic/direct-healing.ts)在朝向范围内选择普通类别、地空可治疗的受伤友方，含本人。优先最低生命比例，其次按仇恨稳定排序。释放时按最新攻击力结算一笔 HP 治疗。施法动作和特殊选人由各人提供。

PHY-X 与守护者 GUA-X 共用[逐笔治疗输出](../../../../../packages/battle/src/content/operators/common/low-hp-healing.ts)。华法琳等使用 HP ≤50%，Touch 和录武官使用 <50%。PHY-Y 按受者根格低地判断，与移动层无关，留待对应消费者接入。见 [Case 83](../../../../research/cases/83-warfarin-healing-and-blood-sample.md)。

## 已接入干员

- [华法琳](warfarin.md)

## 分支验收

[医师验收](../../../../../packages/battle/test/content/operators/medic/physician/physician.test.js)以不同生命上限的地空伤员验证最低血线单体选择及 PHY-X。紧急包扎的两次取样由华法琳个人验收覆盖。
