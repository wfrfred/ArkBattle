# 迷路的巨像

[本体](../../../../packages/battle/src/content/enemies/act12d6/lost-colossus/unit.ts)支持普通关卡 [enemy_2003_rockman L0](../../../research/evidence/enemy-e2-b-20261211/configuration.json#L4129)。[原关](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/roguelike/ro3/level_rogue3_ev-9.json) 0/2/1，路线 11，无覆写。地面步行、沉默免疫。

[Prefab](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L23773) 的普通触发器 6658221834693804316 为 NeverTrigger，接战 3008236236387025180 仅物理近战阻挡者。Attack 原长 155 帧，第 83 帧命中，缩放上限 1，基础间隔 4.4 秒。

[投石](../../../../packages/battle/src/content/enemies/act12d6/lost-colossus/action.ts)由 StunAttack −6299650588273573604 独立触发，初冷和施放结束后冷却各 13 秒，不重置普攻。触发器 −1094923279275622116、选择器 3115312808565440796 在 2.5 格内选一个地空普通目标，排除已有标准 stun 的单位，不排除其他控制或晕免，也不强选阻挡者。

按 [PRTS 技能段](https://prts.wiki/w/迷路的巨像) 将 postFilter 11 落为最近者优先，同距裁决未证。远射 −1852959855268101860 的 Skill 固定 70 帧，第 32 帧发射 `projectile_enemy_rockman`（10 格/秒，寿命 10 秒）。命中才造成 70% 物伤并施加可抵抗的 25 秒晕眩；同次命中的伤害和控制先后未单独核实，项目先伤害、后对存活目标施加控制。

[玩法回归](../../../../packages/battle/test/content/enemies/act12d6/lost-colossus.test.js)
