# 决战者（Duelist）

## 分支特性与一级模组

- **基础（已实现）**：没有实际阻挡关系时禁止普通 SP 正向回复，包含自然、攻击／受击及普通外部回复；阻挡至少一敌即解除本来源的限制，不解除其它阻回，更不等于强制修改 SP。近战普攻通常单目标，阻挡容量由配置决定。依据 `character_table.char_422_aurora`、角色 Trait 阻挡计数与 `SpRecoveryStopped`，见 [Case 09 §2](../../../../research/cases/09-skill-mechanisms-and-requirements.md)。
- **HES-X（已实现）**：以未阻挡时自然回复倍率贡献 −80% 替代基础阻回，阻挡时移除此贡献；外部回复不受该倍率缩放，仍受其它正常限制。原表 `uniequip_002_zumama`、`uniequip_002_aurora`、`uniequip_002_cement` 的 `sp_recover_ratio=-0.8`。
- **HES-Y（待支持）**：森蚺 `uniequip_003_zumama` 的一级特性为未阻挡时自我回技受抑制，实际阻挡时恢复自然速度并增加 ATK、DEF 各 15%。表中 `sp_recover_ratio=-0.999`、`atk=0.15`、`def=0.15`；不能直接等同 −1 或基础的全面阻回，其自然回复下限、组合条件及其他回复方式资格仍待核实。

## 共享程序与边界

- [trait.ts](../../../../../src/content/operators/defender/duelist/trait.ts) 的 `hooks(nonblockingRecovery)` 在入场安装共享 SP 机制：`null` 是基于真实阻挡关系的回复限制，非空值是未阻挡时对自然回复倍率的贡献；当前仅支持基础及 X 的语义。
- 普攻及极光 S1 同义攻击模式沿用[公共单体近战攻击](../../../../../src/content/operators/common/attack.ts)，容量及属性沿用标准配置，极光的具体攻击时序、低技力时缴械及自然回复、弹药技能非分支职责。后续扩展需独立核实 Y 的条件性属性贡献及回复控制，不用当前 Hooks 接口反推其原生机制。

## 已接入干员

- [极光](aurora.md)：基础与 HES-X。

## 分支验收

- [决战者 L3](../../../../../test/content/operators/defender/duelist/duelist.test.js) 验收阻挡对自然和外部回复的影响，以及 X 在未阻挡时仅降低自然回复倍率。Y 尚无验收。
