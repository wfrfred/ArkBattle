# 链术师

## 分支特性与一级模组

- 基础（已实现）：普通攻击在攻击范围内按普通仇恨锁定地空主目标；每条链逐目标结算法术伤害和停顿，随跳数乘 0.85。原表 `char_4004_pudd`、`char_135_halo` 特性以 `attack@max_target`／`attack@chain.max_target` 规定链长（精零至精一为 3、精二为 4，含首段），`attack@sluggish=0.5`。
- CHA-X（待支持）：`uniequip_002_pasngr`、`uniequip_002_leizi` 一级将每跳倍率改为 0.9、停顿延长至 0.8 秒（`attack@chain.atk_scale`、`attack@sluggish`）；异客另有技能链相关覆写，其实际技能路径尚未接入。
- CHA-Y（已实现）：`uniequip_002_halo` 等一级的普通链和相应技能链每跳倍率为 1（分别读 `attack@chain.atk_scale`、`skill@chain.atk_scale` 等），保留停顿。不同角色技能链的长度、衰减与停顿另有实际配置，不由普通攻击自动推导。
- 依据：[Case 26](../../../../research/cases/26-arcane-circle-chain-silence.md)、[链式选敌补证](../../../../research/evidence/chain-targeting-20261208/README.md)。

## 共享程序与边界

- [attack.ts](../../../../../src/content/operators/caster/chain-caster/attack.ts) 提供普通候选、起手锁定根目标以及链弹道输出，可配置根目标数、每链参数、动作时序与等待弹道完成的关系。
- [projectile.ts](../../../../../src/content/operators/caster/chain-caster/projectile.ts) 在抵达位置重新选首段，再按当前段位置选 1.7 半径内最近剩余目标（等距依普通仇恨排序），固定名单，单链内不重复；逐段先尝试停顿再伤害，强停或超时仅保底原目标、消除不结算。复用跨类别 [chain.ts](../../../../../src/content/common/chain.ts) 的去重选择、固定路径与倍率计划；实际逐段状态接续归本分支，不管理免费治疗目标或动态弹跳。
- 尚无实际消费者的 CHA-X 仅记录已证数值与技能覆写轴，不预设特殊技能链或终止策略；多根之间允许重复命中。同一链的运输、释放占用与技能变体须以各自绑定核实。

## 已接入干员

- [星源](astgenne.md)：CHA-Y、独立多根技能及天赋。

## 分支验收

- [chain-caster.test.js](../../../../../test/content/operators/caster/chain-caster/chain-caster.test.js)：抵达再选、锁定后中段离场仍保留段位倍率与 CHA-Y 普通／技能链解除衰减；不代表 CHA-X 已验收。
