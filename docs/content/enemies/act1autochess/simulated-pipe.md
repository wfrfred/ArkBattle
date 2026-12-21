# 假想敌：管、弦

[参数](../../../../packages/battle/src/content/enemies/act1autochess/simulated-pipe/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act1autochess/simulated-pipe/unit.ts)支持卫戍协议 V3_1_1 的 [Lv0 原表](../../../research/evidence/enemy-e1-b-20261211/tables.json#L2113)。h07_03 出普通管 `enemy_9021_acduml`，h08_03 分别出强化管 `enemy_9021_acduml_2` 和弦 `enemy_9022_acdumm`，两图及其 _s 均无 DB 覆写。

两者自缚、禁挡。管的巨型选区宽 4.95、高 2.95，中心相对本体偏移[普通 (0, 1)](../../../research/evidence/enemy-e1-b-20261211/config.json#L8522)、[强化 (1, 1)](../../../research/evidence/enemy-e1-b-20261211/config.json#L18515)。管低于半血时逐笔判定 10% 物法闪避。弦常驻无敌，管退场时按 [4497](../../../research/evidence/enemy-e1-b-20261211/config.json#L50194) 强制击杀场上所有弦，保留余音。

**本地终局取舍**　[普通管](../../../research/evidence/enemy-e1-b-20261211/config.json#L10047)无不死，[强化管](../../../research/evidence/enemy-e1-b-20261211/config.json#L22089)的天赋带 flag 6。强化管在伤害结算中保留至少 1 点生命。[沙盒首领战](../../../../apps/sandbox/README.md#首领回合)按训练规则在余 1 点时使其退场并清除弦。独立构造时由外部玩法负责终局。

## 行动与召唤

[全场选敌](../../../../packages/battle/src/content/enemies/act1autochess/simulated-pipe/action.ts)按仇恨优先一只对应形态的[余音](reverberation.md)，没有时普攻改选我方地空普通目标。技能准备时检查技力并锁定全部对应形态的余音，实际起手时扣费，扣费失败则取消。结束后重新计冷却。

| 来源 | 优先及召唤形态 | 普攻总帧 / 首发 | 技能总帧 / 首发 | 初冷 / 冷却（秒） | 技力消耗 / 上限 |
| --- | --- | --- | --- | --- | --- |
| 管 | 断弦 | 100 / 25 | 裂管之奏 125 / 46 | 40 / 50 | 50 / 50 |
| 弦 | 裂管 | 55 / 15 | 断弦之奏 100 / 61 | 12 / 25 | 25 / 35 |

客户端 26-11-27，管两招均只等首个动画事件，后两发[各等 0.25 秒](../../../research/cases/07-action-timing-and-animation.md#L237)，原速各 8 Tick。管技能固定时序，普攻[逐段取样](../../../../packages/battle/src/content/enemies/mechanics/multi-ranged-attack.ts)，已开始的等待保留原时长。其余随攻击周期缩放，上限 1。弦每招单发。[追踪弹](../../../../packages/battle/src/content/enemies/act1autochess/simulated-pipe/projectile.ts)速度 10，命中目标及周围我方，范围无视迷彩，每笔法伤 100%。[管](https://prts.wiki/w/假想敌：管)取弹体半径 1.8，技能表的 0.8 未见绑定到全场选择器或覆盖弹体的证据。[弦](https://prts.wiki/w/假想敌：弦)社区记为 3.0，采用[当前弹体](../../../research/evidence/enemy-e1-b-20261211/config.json#L43441)与技能表的 1.6。

技能[先附加再结算法伤](../../../research/cases/27-attack-additions-and-damage-events.md#L86)。[弦 4490](../../../research/evidence/enemy-e1-b-20261211/config.json#L49678)附加攻击力 25% 的凋亡损伤，再将命中的余音切至断弦，本击按新形态反击。[管 4503](../../../research/evidence/enemy-e1-b-20261211/config.json#L50829)先以附着者为中心在半径 1.8 内对我方施加 25% 凋亡，再对附着者施加 25% 凋亡。按[弹体未限制只附着追踪目标](../../../research/evidence/enemy-e1-b-20261211/config.json#L42802)逐个命中展开，重叠次数未实机确认。发射者退场后，法伤与凋亡沿用发射时攻击力，来源为空。

[各自每 0.5 秒检查生命](../../../../packages/battle/src/content/enemies/act1autochess/simulated-pipe/summon.ts)，首次判档及换档重新计时，半血及以上每 40 秒、以下每 20 秒。复用 [summon_enemy 单条 Spawn](../../../research/evidence/enemy-e1-b-20261211/tables.json#L6798) 的路线、偏移、等待、统计和扣血登记，独立于波次。缺模板时不生成。[回归](../../../../packages/battle/test/content/enemies/act1autochess/simulated-pipe.test.js)使用真实 ID 与隔离分支模板。[沙盒回归](../../../../apps/sandbox/test/formation.test.mjs)另验证强化管和弦一同入场及退场。
