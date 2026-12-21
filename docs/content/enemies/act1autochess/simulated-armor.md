# 假想敌：胄

[本体](../../../../packages/battle/src/content/enemies/act1autochess/simulated-armor/unit.ts)支持[普通版 `enemy_9013_acstmk`](../../../research/evidence/enemy-e1-a-20261211/configuration.json#L3212)与[隐秘版 `enemy_9013_acstmk_2`](../../../research/evidence/enemy-e1-a-20261211/configuration.json#L3455)。[回归](../../../../packages/battle/test/content/enemies/act1autochess/simulated-armor.test.js)取 act3autochess 的 h07_01、h08_01 和各自的 `_s` 等级 0 无覆写引用，编译妖怪分支，单独验证本体。两版均自缚、不可阻挡，受击矩形 4.95 × 2.95，向上偏移 1 格。

- **普攻**每 4 秒在半径 8 内随机锁定一名地空目标。[Attack](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L14710) 第 20 帧按攻击力 100% 结算法伤，第 63 帧结束。射线弹体的飞行时间未证，采用释放即命中。
- **灭顶之灾**首冷却 20 秒，后续 25 秒，优先于其他技能。按普攻范围起手，[Skill_1](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L24216) 第 37 帧重新选择攻击力最高的干员，发射一枚[刺胄之弹](armor-missile.md)，第 70 帧结束。[低血后继](../../../research/evidence/enemy-e1-a-20261211/holder.json#L3734)为空，与 [PRTS 修订说明](https://prts.wiki/w/假想敌：胄)一致，低血仍只发一枚。
- **死亡集群**普通版立即就绪，隐秘版首冷却 10 秒。[技能 2](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L15643) 用 Skill_3 第 64 帧召唤，第 115 帧结束，再冷却 50 秒。每次复用 `boss_summon_enemy` 的单条 Spawn 路线，不消耗分支进度。[妖怪](../initial/yokai.md)被击杀时对召唤者造成其当前最大生命 2% 的[真实伤害](../../../research/evidence/enemy-e1-a-20261211/holder.json#L2047)，抵达出口照常扣点。模板的 ATK 乘区未找到对应黑板值，保留妖怪原属性。`max_hp` 和隐秘版 `summon.hp_ratio` 的用途未证。
- **隐秘版开场**由[技能 3](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L23701)占用 Revive 的 133 帧，无攻击事件。剑、锤由关卡波次投放。
- **护甲与不死**每 0.3 秒检查[生命比例](../../../research/evidence/enemy-e1-a-20261211/holder.json#L2154)，严格低于 20% 时物法伤害减半，回到阈值即在下次检查解除。两版共用[天赋 flag 6](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L22432)，按标准不死保留至少 1 HP。[沙盒首领战](../../../../apps/sandbox/README.md#首领回合)在受伤后余 1 HP 时按训练规则处理退场。
