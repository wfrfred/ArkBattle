# 决战者（Duelist）

## 分支特性与一级模组

- **基础（已实现）**：没有实际阻挡关系时禁止普通 SP 正向回复，包含自然、攻击／受击及普通外部回复；阻挡至少一敌即解除本来源的限制，不解除其它阻回，更不等于强制修改 SP。近战普攻通常单目标，阻挡容量由配置决定。依据 `character_table.char_422_aurora`、角色 Trait 阻挡计数与 `SpRecoveryStopped`，见 [Case 09 §2](../../../../research/cases/09-skill-mechanisms-and-requirements.md)。
- **HES-X（已实现）**：以未阻挡时自然回复倍率的加算贡献 −80% 替代基础阻回，阻挡时移除此贡献；外部回复不受该倍率缩放，仍受其它正常限制。原表 `uniequip_002_zumama`、`uniequip_002_aurora`、`uniequip_002_cement` 的 `sp_recover_ratio=-0.8`。
- **HES-Y（已实现）**：未阻挡时自然回复倍率加算 −0.999，阻挡时撤销这一项并提高攻击和防御各 15%。与 X 一样允许普通外部回技。
- **RA-α（普通战斗）**：森蚺未阻挡时自然回复倍率加算 −1，阻挡时撤销。普通外部回技可用。依据 [Case 77](../../../../research/cases/77-duelist-recovery-and-transformation.md)。

## 共享程序与边界

- [trait.ts](../../../../../packages/battle/src/content/operators/defender/duelist/trait.ts) 的 `hooks(nonblockingRecovery)` 在入场时登记 SP 规则，`null` 表示未阻挡时禁止普通回复，数值表示未阻挡时对自然回复倍率的加算贡献。Y 另用 `blockingBonus` 按实际阻挡关系提供攻防。
- 普攻沿用[公共单体近战攻击](../../../../../packages/battle/src/content/operators/common/attack.ts)。各自的攻击模式、阻挡控制及天赋独立装配。

## 已接入干员

- [极光](aurora.md)支持基础与 HES-X。
- [森蚺](eunectes.md)支持基础、HES-X、HES-Y 和 RA-α 的普通战斗效果。

## 分支验收

- [决战者 L3](../../../../../packages/battle/test/content/operators/defender/duelist/duelist.test.js)覆盖阻挡与外部回技、X 的同区加算、Y 的空挡倍率与条件攻防。RA-α 的普通关边界由[森蚺 L4](../../../../../packages/battle/test/content/operators/defender/duelist/eunectes.test.js)覆盖。
