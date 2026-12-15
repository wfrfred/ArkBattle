# 阿米娅

## 支持范围

- 术师 `char_002_amiya`，全部合法养成、潜能、三技能各十级和 CCR-Y（`uniequip_002_amiya`）三级。其他职业形态独立处理。
- [中坚术师契约](README.md) · [装配](../../../../../packages/battle/src/content/operators/caster/core-caster/amiya/unit.ts) · [个人验收](../../../../../packages/battle/test/content/operators/caster/core-caster/amiya.test.js)

## 关键机制与依据

- **情绪吸收**精二解锁。来源伤害应用后仅对仍存活的目标回攻击档技力，击杀通知单独回击杀档。潜能与 Y2/3 数值取天赋黑板。CCR-Y 精英及领袖的来源公式回技独立判定。[Case 90](../../../../research/cases/90-core-caster-winds-and-spells.md#阿米娅)
- **普攻与战术咏唱·γ型**按 0.483 秒显式前摇，首弹负责伤害。技能复用[限时攻速强化](../../../common/README.md#干员公共技能)，对普攻的攻击力和弹数无影响。[技能与天赋表](../../../../research/evidence/b5-core-caster-20261211/tables.json)
- **精神爆发**自动付费，5 Tick 后切入连射，攻击显式前摇 0.667 秒，每 0.1 秒随机重选，允许重复。各弹共用本轮法术命中结果，独立接收。结束时恢复普攻并安装可抵抗的眩晕。[能力与弹道](../../../../research/evidence/b5-core-caster-20261211/prefabs.json)
- **奇美拉**付费后等待 4 Tick，再提升攻击和生命上限，替换范围，按 0.867 秒前摇发射真实伤害弹，免于物理和法术命中抽样。正常结束走[强制撤退](../../../../../packages/battle/src/content/operators/common/forced-retreat.ts)，返费并进入再部署冷却。[Case 90](../../../../research/cases/90-core-caster-winds-and-spells.md#阿米娅)

## 取舍与未核实项

- S2、S3 的 CastSkill 均不单独播放未付费开场。`ActiveBuffAbility` 的 `_waitForCasting=1`，`_preDelay` 分别为 0.167 和 0.133 秒，计入本轮持续时间。技能等待与攻击前摇各按[固定等待](../../../../research/cases/07-action-timing-and-animation.md#L223)量化，未实机逐帧核验。

- 普攻与精神爆发合并计算 0.15 秒启动与 0.15 秒飞行的到达时点。飞行段按剩余时间追踪目标，强停只尝试一次原目标结算，消弹无输出。省略普攻两枚无伤害的表现弹，涉及逐弹拦截数量时可能有差异。
