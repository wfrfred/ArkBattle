# 无畏者（Dreadnought）

## 分支特性与一级模组

- 基础：常规阻挡容量为 1，普通单目标近战物理输出，自身合格阻挡对象优先；已实现。原表 `character_table.char_208_melan`。支援机械 Castle-3（`char_286_cast3`）另有部署数量豁免和超长再部署时间，不是普通分支共性，尚未接入。
- DRE-X：攻击被阻挡对象时赋予 1.15 的攻击力倍率。原表 `uniequip_002_franka`、`uniequip_002_nearl2` 的 `atk_scale`；耀骑士临光的装备另有 TOKEN 特性参数。未实现，阻挡关系的精确资格、公式入口及召唤物绑定待核。
- DRE-Y：每次部署一次致死干预，避免直接退场并回复全部生命，同时最大生命降至原先的 40%、攻速 +30。原表 `uniequip_002_skadi` 的 `max_hp/hp_ratio/attack_speed`。未实现；生命归零干预优先级、最大生命变化与满血恢复顺序及可干预的事件类型待核（通用生命证据见 [Case 11](../../../../research/cases/11-damage-apply-and-hp-application.md)）。

## 共享程序与边界

- 基础阻挡容量使用标准 Blocker 配置，普通近战选敌直接取 [targeting.ts](../../../../../src/content/common/targeting.ts) 的 `melee`、`hasMelee`；尚无独立分支共享程序。
- [玫兰莎](melantha.md) 的首轮／续轮攻击会话按实际动画能力表达（[Case 07](../../../../research/cases/07-action-timing-and-animation.md)），不是全分支特性；未来 X 的目标条件及 TOKEN 适用性、Y 单次部署的生命干预与后续属性是已知共享扩展轴，待实际接入核对。

## 已接入干员

- [玫兰莎](melantha.md)（无模组）。

## 分支验收

- 无独立 L3；基础行为沿用标准近战规则和[攻击会话公共代表](../../../../../test/content/actions/session.test.js)，[Roster](../../../../../test/content/operators/roster.test.js) 仅负责接入冒烟。
