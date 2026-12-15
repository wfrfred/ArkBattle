# 铁卫（Protector）

## 分支特性与一级模组

- **基础（已实现）**：常规阻挡容量 3；普通物理近战单目标，优先自身阻挡对象，不足则按通常范围与普通受选资格选择。依据 `character_table.char_500_noirc`、`char_150_snakek` 等的 `blockCnt` 与实际攻击配置；阻挡优先策略见 [Case 33 §4.4](../../../../research/cases/33-targeting-and-targetable-pipeline.md)。
- **基础个体例外（待接入）**：Friston-3（`char_4093_frston`）仍有容量 3，但部署不占通常人数额度且再部署周期显著更长；这属于该低星支援机械的特殊部署政策，而非其它铁卫的共享条件。
- **PRO-X（已实现）**：有实际阻挡关系时增加一次 DEF 20% 的乘法贡献，不随阻挡人数叠加。原表 `uniequip_002_snakek`、`uniequip_002_bison` 等的 `def=0.2`。
- **PRO-Y（已实现）**：一级模组基础属性 `block_cnt=1`（如 `uniequip_002_yak`、`uniequip_002_zebra`），相对原容量加一，而非强制设为 4，仍允许技能等机制改变有效容量。

## 共享程序与边界

- [公共单体近战攻击](../../../../../packages/battle/src/content/operators/common/attack.ts) 的 `createMeleeAttack` 为受支持的普通物理单目标近战构造器，采用公共阻挡优先选择、攻速周期及角色提供的动画时序；专属群攻、停止攻击与攻击替换由具体技能处理。
- [trait.ts](../../../../../packages/battle/src/content/operators/defender/protector/trait.ts) 的 `blockedDefense(id, amount)` 在入场登记按当前实际阻挡关系动态取值的 DEF 贡献，增量为 0 时不安装。PRO-Y 直接解析标准属性，无额外共享 Hook。
- 后续支援机械部署额度、不同角色技能改变容量／范围及普通攻击时序，按实际内容核实，不在共享普通攻击内推断其特化。

## 已接入干员

- [拜松](bison.md)、[泡泡](bubble.md)、[蛇屠箱](cuora.md)：基础与 PRO-X。
- [角峰](matterhorn.md)：基础与 PRO-Y。

## 分支验收

- [铁卫 L3](../../../../../packages/battle/test/content/operators/defender/protector/trait.test.js)：X 的实际阻挡条件与单次 DEF 增益；Y 为标准属性配置，参见角峰备忘的接入和参数验收，无独立 Y 机制测试。
