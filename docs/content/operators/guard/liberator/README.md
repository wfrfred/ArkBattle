# 解放者（Liberator）

## 分支特性与一级模组

- 原表 `librator`，本地 `GUARD/LIBERATOR`。待机不发动普通攻击，最终阻挡容量归零，外部加阻挡在此期间仍可登记。技能实际生效后撤销归零、查找阻挡对象，结束恢复待机。场下的 Card 也按零阻挡采样。
- 待机每秒获得一份蓄势，按 `atk / max_stack_cnt` 增加普通攻击力乘区。现行上限 40 份，共 +200%。技能实际生效期间保留周期相位并暂停加层；技能自行决定开技、收尾如何处理已有份数和面板加成。
- LIB-X（已实现）每次部署按隐藏天赋 `10_root.init_atk` 授予初始加成，+100% 对应 20 份。技能结束不会再次赠送。现行四名解放者只实装 X，见[全分支原表](../../../../research/evidence/liberator-20261211/tables.json)与[Case 67](../../../../research/cases/67-liberator-charge-and-retaliation.md)。

## 共享程序与边界

- [trait.ts](../../../../../packages/battle/src/content/operators/guard/liberator/trait.ts) 以技能私有状态保存份数和一秒周期，普通攻击力贡献独立发布。主动技能组合进入战斗、清层和退出战斗操作。初始阻挡修正使用 Card 的 Unit 初始化 Hook。
- 技能攻击按实际配置选择地面或地空范围、攻击名额、触发帧与伤害类型。[近战选敌](../../../../../packages/battle/src/content/common/targeting.ts)优先保留合法阻挡目标，再按当前范围和运动层补足。反伤和附伤归具体天赋、技能。

## 已接入干员

- [玛恩纳](mlynar.md)（X）。

## 分支验收

- [L3 · liberator.test.js](../../../../../packages/battle/test/content/operators/guard/liberator/liberator.test.js) 覆盖场下和待机零阻挡、技能切换、部署预置与整秒发布。
