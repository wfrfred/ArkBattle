# “余音”

[参数](../../../../packages/battle/src/content/enemies/act1autochess/reverberation/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act1autochess/reverberation/unit.ts)支持 [`enemy_9023_acdums`](../../../research/evidence/enemy-e1-b-20261211/tables.json#L3051) 的等级 0 配置。卫戍协议 V3_1_1 非教学 h07_03、h08_03 及其 _s 版本有独立波次和分支出兵。波次及[弦召唤](simulated-pipe.md)默认裂管之音。管召唤入场后立即切成断弦之音。弦技能命中时在主伤害前切到断弦，重置形态受击计数，保留技力与当前普攻。已是断弦时不重置。

## 三种计量

- [PropLikeEnemy](../../../research/evidence/enemy-e1-b-20261211/config.json#L23880) 在两种形态都使用[次数生命](../../../../packages/battle/src/content/common/effects/hit-count.ts)，保留正常伤判值，每笔准入扣血实际减 1，禁止恢复。参见 [Case 109](../../../research/cases/109-stronghold-enemy-mechanism-contracts.md)。
- [受伤处理](../../../../packages/battle/src/content/enemies/act1autochess/reverberation/resonance.ts)按 [Holder 4502](../../../research/evidence/enemy-e1-b-20261211/config.json#L50722) 累计到达 receiving 的伤害，包含本轮已取消的样本。每十笔切形态并重置计数。裂管之音攻速 +50，断弦之音攻击力 +50%、移速 +20%。[Holder 4501](../../../research/evidence/enemy-e1-b-20261211/config.json#L50683) 每笔触发半径 1.6 的地空群攻，造成攻击力 10% 的法术伤害及攻击力 10% 的凋亡损伤。同一只余音的反击尚在结算时，泡泡等反伤仍计次和扣血，但不递归发动同一次反击。该重入处理是项目约定。切换当笔按先切形态、再反击处理，原生同级节点先后未独立确认。
- 受击回复技力独立判定，满值 12。[Holder 4488](../../../research/evidence/enemy-e1-b-20261211/config.json#L49554) 每秒检查一次，满值触发[全场同 ID 合奏](../../../../packages/battle/src/content/enemies/act1autochess/reverberation/ensemble.ts)。[各自按当前模式](../../../research/evidence/enemy-e1-b-20261211/config.json#L50483) 检查施放资格并清空技力。裂管、断弦分别在半径 0.8、1.6 内造成攻击力 100% 的法术伤害，另附 30%、50% 凋亡损伤。清空后同批满技力不会再次发起。原表生命仅 10，单靠逐次实扣无法攒满，未额外补技力。

阻挡体积 2，近战法术普攻只打阻挡者。客户端 26-11-27 的 Attack_A、Attack_B 均 30 帧，第 6 帧释放，速度和缩放上限为 1。Skill_A、Skill_B 均 60 帧，第 21 帧有事件，但合奏与反击实际为直接发动、零前摇、不等待事件，按即时结算处理。无自主启动的普通技能冷却循环。

[验收](../../../../packages/battle/test/content/enemies/act1autochess/reverberation.test.js)覆盖实扣与伤判分离、受伤反击、已取消样本往返切形态和同时满技力时的两种合奏。
