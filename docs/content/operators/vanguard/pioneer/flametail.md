# 焰尾

## 支持范围

- 尖兵 `char_420_flamtl`（Flametail）：S1／S2／S3、两天赋、SOL-X（`uniequip_003_flamtl`）与 SOL-Y（`uniequip_002_flamtl`）各三级，参数随固定原表；无专属召唤物或装置。
- 验收：[焰尾](../../../../../packages/battle/test/content/operators/vanguard/pioneer/flametail.test.js)、[尖兵分支](README.md)。

## 关键机制与依据

- **前锋剑术**：实际物理或法术闪避 MISS 获得不叠加的下一攻击强化标记，非 HIT_FAILED／BLOCKED，不立即反击。精一单体、精二按当前阻挡容量选敌（至少1，优先实际阻挡），实际释放附着时消费标记；每个目标在第一击前获得独立的延迟第二击。第二击固定0.2秒、NORMAL/PHYSICAL/MELEE，使用当前来源攻击力与独立 `attackHit: null`，不重新择敌；未附着前取消不消耗标记，已附着的第二击不因动作结束或技能形态切换取消。Y2/3 两段倍率提高。依据 [Case 27](../../../../research/cases/27-attack-additions-and-damage-events.md)、[Case 38](../../../../research/cases/38-damage-classification-and-permissions.md) 和[本批延迟上下文](../../../../research/evidence/pioneer-context-20261211/README.md)。
- **红松骑士团团长**：己方普通卡西米尔干员（包含自身）全场物闪，不含非普通干员的装置／召唤物；同天赋来源按 DEFAULT 概率取强，仍与其他闪避机制独立。SOL-X 二、三级提高概率，仅为同账户其他合资格干员的正常 Card 部署登记返费标记，同一部署同组取最高返费。无卡直接入场、已有单位与自身不计；再部署同样可触发。
- **S1 迅敏直觉**：自动产费并获得单次保证物理闪避（私有 UNIQUE，不蓄积）。使用已公开的 HP decrease.receiving 与 MISS 取消协议，仅本实例自身成功取消才消费；若其他来源先取消、无命中、抵挡或禁止 MISS，则保留。遵循普通闪避的工作值与 RNG 政策，不改变 Core 标准 dodge。
- **S2 红松林**：独立施法即使无目标也产费；35F 固定占用，第15F与第21F分别重新择敌，范围内最多6名地空普通目标，双释放共用本轮命中样本，主伤 NORMAL/PHYSICAL/MELEE 并前置短眩晕。开启独立10秒发放窗口，每0.2秒（首检0.2秒）向当前范围内符合类别的己方单位（含自身及符合资格召唤物／装置）附着物闪；离开范围保留已附着闪避，清洗后仍在范围可重新发放，窗口或来源结束一并清除。非即时接触光环。
- **S3 焰心**：开场6F，8秒内加攻、缩短基础攻击间隔、阻挡容量+1、物法闪避并每秒产费1（共8）。技能内通常攻击仍单体，只有前锋剑术强化轮使用群攻容量；进出形态重置攻击，强化标记不因技能结束消失。普攻38F/18F、技能内16F/6F。
- **模组**：SOL-X 复用尖兵阻挡攻防；SOL-Y 复用首次实际成功付款后的优惠消费，不把首次优惠当成永久静态费用。实际 X2/3 GlobalAuraAbility（5651252251861468123／-7159864807349802823）绑定返费，Y Card 组件（4074774413695565123 等）绑定首次优惠；通用部署费用政策参见 [Case 24](../../../../research/cases/24-deployment-cost-and-supply.md)。

## 原生边界与取舍

- T1 延迟 AdvancedApplyDamage 的普通有源路径不缓存来源攻击力；来源离场后不输出。L3 已核实延迟回调无原攻击轮命中上下文，区别于 S2 同轮二次释放；S2 实际 `UpdateTargets(true)` 每次释放重新择敌。见[本批通用证据](../../../../research/evidence/pioneer-context-20261211/README.md)，不以静态 `AT_SPELL` 配置猜测执行结果。
- 已直接核实实际动画映射 `Skill_2→Skill_1`、`Skill_3_Begin→Skill_2_Begin`、`Skill_3_Loop/Attack_2→Skill_2_Loop/Attack_2`。S3 开场前／后朝向为6F／8F，项目二维取前向6F；实际攻击时序与证据见[动画映射](../../../../research/evidence/pioneer-context-20261211/flametail-animation-mapping.json)。
- 单次物闪按 B2 裁决使用焰尾私有组合，非全游戏新的共享效果身份。跨来源返费以 Core 已有实际 Card 部署与进入事件配对原生 POST_BORN／LOCATE 语义；不存在中间独立玩家操作，不把标记寿命外推为跨部署待用返费。具体范围发放走30Hz时钟。
- 资料：[PRTS 焰尾](https://prts.wiki/w/Flametail)、固定原表 `character/skill/range/battle_equip/uniequip_table`、实际 charpack `char_420_flamtl.adceb1.ab`、skill/equip Holder、[归档证据](../../../../research/evidence/pioneer-context-20261211/README.md)。
