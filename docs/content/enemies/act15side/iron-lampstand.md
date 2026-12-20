# 铁灯盘

## 战斗行为

铁灯盘有 45 次生命，来自[堂皇](waregeist-lantern.md)死亡派生，亦可单独按 ID 解析。

[次数生命](../../../research/cases/114-enemy-devour-counted-damage-and-transfer.md#L17)按每笔准入负量实扣 1，不能恢复。伴生在地面步行，无普攻，也不会被普通阻挡。物理、法术和真实伤害均可扣除次数。

## 支持范围与依据

[参数](../../../../packages/battle/src/content/enemies/act15side/iron-lampstand/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act15side/iron-lampstand/unit.ts)支持卫戍协议 V3_1_1 [等级 0 资料](../../../research/evidence/enemy-e6-c-20261211/tables.json#L3455)的 `enemy_1210_msfden_2`。h07_03 及其 _s 关仅引用此 ID。关卡词条对最大生命倍率的排除归模式层。验证按 ID 构造和入场，模式投放另计。

[原生配置](../../../research/evidence/enemy-e6-c-20261211/config.json#L6338)的 PropLikeEnemy 根为 1417723506505197673。26-11-27 的 `enm_art_9.a8a7f4.ab` 仅绑定 Default、Idle、Move。

[玩法回归](../../../../packages/battle/test/content/enemies/act15side/iron-lampstand.test.js)
