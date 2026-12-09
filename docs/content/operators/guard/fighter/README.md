# 斗士（Fighter）

## 分支特性与一级模组

- 基础：常规阻挡容量为 1，普通单目标近战物理攻击，自身合格阻挡者优先。已实现；原表 `character_table.char_155_tiger`。
- FGT-X：额外提供 15% 物理闪避概率。已实现；原表 `uniequip_002_chyue`、`uniequip_002_jaksel` 的 `prob`，走标准伤判及成功取消通知。独立闪避来源分别抽样，不作概率直接加和，见[杰克](jackie.md)及 [Case 38 §5](../../../../research/cases/38-damage-classification-and-permissions.md)。
- FGT-Y：生命比例严格超过一半时额外获得 10 攻速；原表 `uniequip_002_f12yin`、`uniequip_003_chyue`，后者显式含 `hp_ratio=0.5`。未实现，实际检查周期、重新满足条件及边界时点待核。

## 共享程序与边界

- 尚无独立分支共享程序；阻挡使用标准 Blocker，近战选择使用 [targeting.ts](../../../../../src/content/common/targeting.ts) 的 `melee`，X 直接安装标准 [dodge](../../../../../src/core/effects/protection/damage.ts)（物理），无需额外封装。
- [杰克](jackie.md) 的成功闪避后攻速奖励、S2 反击属于个体机制，不是 X 所有角色自带的后继。未来按 Y 的条件攻速及实际配置核实生命门槛更新，不从个体受击天赋推出共性。

## 已接入干员

- [杰克](jackie.md)（X）。

## 分支验收

- 无独立 L3；标准闪避由公共伤判承担，[杰克 L4](../../../../../test/content/operators/guard/fighter/jackie.test.js) 验收个人闪避后继和反击，不替代 Y 验收。
