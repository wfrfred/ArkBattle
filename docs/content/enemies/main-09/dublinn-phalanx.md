# 深池方阵战士与深池方阵指挥官

卫戍协议 V3_1_1 非教学关卡的[随队和悬赏配置](../../../research/evidence/enemy-e4-a-20261211/tables.json#L6119)涉及 `enemy_1169_duphlx` 和 `enemy_1169_duphlx_2`。基础型另见 `enemyeffect_15_1` 和 `enemyeffect_15_4`。[参数](../../../../packages/battle/src/content/enemies/main-09/dublinn-phalanx/parameters.ts)保留实际 ID，[本体](../../../../packages/battle/src/content/enemies/main-09/dublinn-phalanx/unit.ts)按普通步行构造，抽选与投放由模式层负责。

[原表](../../../research/evidence/enemy-e4-a-20261211/tables.json#L4792)的 1.5 格半径用于[方阵光环](../../../research/evidence/enemy-e4-a-20261211/config.json#L13276)。两型共享 `duphlx_mask`，每名其他同侧方阵成员为范围内可选的同族提供 200 防御。每个来源单独生效，离开接触或来源退场只撤该份。[折射](../../../../packages/battle/src/content/enemies/mechanics/refraction.ts)增加 70 法抗，沉默期间暂停，互相加防仍有效。[跨等级回归](../../../../packages/battle/test/content/enemies/main-09/dublinn-phalanx.test.js)覆盖叠加和撤销。

[近战](../../../research/evidence/enemy-e4-a-20261211/config.json#L16444)仅攻击阻挡者，造成攻击力 100% 的物理伤害。两型基础周期 2.5 秒。客户端 26-11-27 的默认 Combat 绑定 Attack，原长 50 帧，第 18 帧释放，映射速度 1，缩放上限 1.1。
