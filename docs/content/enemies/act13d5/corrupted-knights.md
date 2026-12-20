# 腐败骑士与凋零骑士

[本体](../../../../packages/battle/src/content/enemies/act13d5/corrupted-knights/unit.ts)支持[原表](../../../research/evidence/enemy-e2-b-20261211/configuration.json#L972)的 `enemy_1513_dekght` 与 `enemy_1513_dekght_2` L0、L1。[camp_r_01](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/campaign/level_camp_r_01.json) 的 7/1/17 与 7/3/13 分别使用 L0、路线 335 与 362，均无覆写。两者均地面步行、阻挡体积 1、沉默免疫。

[Prefab](../../../research/evidence/enemy-e2-b-20261211/prefabs.json) 两根 −2189608335957417391、9182657222317171443。全局光环 3101978916159431249、−7435507025098054925 只给实际同场的另一 ID 挂标记，忽略不可选。来源离场时[标记结束](../../../research/evidence/enemy-e2-b-20261211/holder.json#L1110)，存活者永久攻击力 +80%、攻速 +100、移速乘项 +150%。单独出场不触发。多对同场的重复狂暴未证，按同组单份生效。

- 腐败普攻 −5265733058603244975 对阻挡者造成物伤，71 帧第 33 帧命中。ChargeAttack 1023086568793907793、−724386415421349295 初冷和结束后冷却各 22 秒，蓄力 4 秒后打出 3 倍物伤。三段动画 1393111570052293201 的开始段计入蓄力，随后按 Skill_End 的 64 帧第 33 帧命中，结束重置普攻。三段衔接的精确帧未证。[Holder 155](../../../research/evidence/enemy-e2-b-20261211/holder.json#L1046) 以主目标为中心对正交四格其他地面目标溅射，普攻 1 倍、蓄力 3 倍。溅射与主击使用[同一攻击轮命中结果](../../../architecture/resource.md)。
- 凋零普攻 −4308734516645338381 对至多两人造成法伤。TripleAttack −3268388699551505677、−8839104123205131533 初冷和结束后冷却各 22 秒，不重置普攻，至多三人。两者按仇恨选取地空普通目标。普攻的[起手事件与面向](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L7464)以阻挡者为目标，未被阻挡时取名单首位。阻挡者已在箭矢名单中则保留原序，缺席时[替换末位，空名单则直接补入](../../../research/cases/33-targeting-and-targetable-pipeline.md#L312)。技能独立选取。两者均 50 帧第 30 帧发射[追踪弹](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L680)，速度 10，寿命 5 秒。技能弹命中不扣血，逐目标独立挂弹。[Holder 157](../../../research/evidence/enemy-e2-b-20261211/holder.json#L1203) 在 2.5 秒后检查来源仍存活，先对当时十字范围内其他地空目标造成 1.6 倍法伤，移除本弹，再对宿主造成一次 1.6 倍法伤。爆炸独立于发射轮的命中结果，来源提前离场不爆炸。零倍率直击的额外命中回调、选择器同仇恨裁决未证。

[玩法回归](../../../../packages/battle/test/content/enemies/act13d5/corrupted-knights.test.js)
