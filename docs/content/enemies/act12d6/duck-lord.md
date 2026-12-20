# 鸭爵

[参数](../../../../packages/battle/src/content/enemies/act12d6/duck-lord/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act12d6/duck-lord/unit.ts)支持 [`enemy_2001_duckmi`](../../../research/evidence/enemy-e6-c-20261211/tables.json#L21) 等级 0、1、2 和 `enemy_2001_duckmi_2` 等级 0，分别对应悬赏 `enemyeffect_5` 和乐队 `aceffect_band_16`。两型共用基础型 Prefab，保留各自 ID。

[普通和奔跑模式](../../../research/evidence/enemy-e6-c-20261211/config.json#L19855)共用步行与地面受选资格。

两种模式均无攻击，不允许普通阻挡。按[事件 10](../../../research/evidence/enemy-e6-c-20261211/config.json#L27094)在伤害接收阶段第一次遇到未取消的非流失伤害后[切换奔跑](../../../../packages/battle/src/content/enemies/act12d6/duck-lord/run.ts)。基础型移速倍率区增加 400%，乐队型增加 300%，后续受击不重复增加。HP 调整、生命流失均不切换。死亡奖励及动态投放归模式层。

[乐队型回归](../../../../packages/battle/test/content/enemies/act12d6/duck-lord.test.js)覆盖生命流失、首次受击和再次受击。 [PRTS · 鸭爵](https://prts.wiki/w/鸭爵)
