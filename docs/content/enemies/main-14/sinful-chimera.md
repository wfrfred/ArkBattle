# 孽罪奇美拉、渎罪奇美拉

[参数](../../../../packages/battle/src/content/enemies/main-14/sinful-chimera/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-14/sinful-chimera/unit.ts)支持 [`enemy_1425_lrcmra`](../../../research/evidence/enemy-e5-c-20261211/tables.json#L3705) 和 [`enemy_1425_lrcmra_2`](../../../research/evidence/enemy-e5-c-20261211/tables.json#L3930) 的等级 0 配置。卫戍协议 V3_1_1 非教学 SPECIAL 池有两型，静态出兵只确认普通型。默认近战物理，仅攻击阻挡者。

## 转换条件

[Holder 3581](../../../research/evidence/enemy-e5-c-20261211/config.json#L25969) 每 0.5 秒查有效的 `enemy_bigstorm[mark]`、`buff_originum[tile]`、`enemy_lrcmra[originum][mark]`。命中任一标记时[强制发动 triggerAnim](../../../../packages/battle/src/content/enemies/main-14/sinful-chimera/conversion.ts)，中断普攻，期间束缚、缴械并强制缴械。招式为 NeverTrigger，不按 9999 秒冷却自主发动。[Holder 3579](../../../research/evidence/enemy-e5-c-20261211/config.json#L25927) 在施法效果结束时单向切入源石形态，改为近战法术。两型的 `AtkBoost.atk` 均为 0，按表不额外增攻。

客户端 26-11-27 的 Attack_1、Attack_2 均 40 帧，第 23 帧释放，速度及缩放上限为 1。Skill 动画 56 帧、事件在第 35 帧，按固定前后摇 1.17 与 0.66 秒合计占用 55 帧，切换取施法结束。

## 源石污染

[接触光环](../../../../packages/battle/src/content/enemies/main-14/sinful-chimera/aura.ts)按 [OrigAura](../../../research/evidence/enemy-e5-c-20261211/config.json#L17082) 覆盖半径 1.2 内双方其他地面普通目标，授予奇美拉污染标记，技力自然回复倍率减 0.8，每 0.5 秒结算一次[无源环境真实伤害](../../../research/evidence/enemy-e5-c-20261211/config.json#L26081)，不触发受击技力。离开范围或来源离场即移除。另一只奇美拉可由这个标记转化。

[Case 113](../../../research/cases/113-enemy-rebirth-typed-count-shields-and-inheritance.md) 未证实本模式有首个风暴或地块标记生产者。现有萨卡兹枯朽系列的 `enemy/pollution` 只针对敌对目标，不能作为这三个标记之一。未模拟外部风暴、地块与光环重叠时的伤害择强。[验收](../../../../packages/battle/test/content/enemies/main-14/sinful-chimera.test.js)仅以夹具注入外部标记，验证普通污染不触发、强制缴械、切换与传播。
