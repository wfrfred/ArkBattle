# 御4

[参数](../../../../packages/battle/src/content/enemies/initial/defense-drone/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/initial/defense-drone/unit.ts)支持 `enemy_1017_defdrn` 的[等级 0、1](../../../research/evidence/enemy-e3-a-20261211/tables.json#L2547)。卫戍协议 V3_1_1 非教学配置有[特殊敌候选](../../../research/evidence/enemy-e3-a-20261211/tables.json#L4629)和[护障·P 精英随队](../../../research/evidence/enemy-e3-c-20261211/tables.json#L4717)入口。抽选、等级选择与投放归模式层。

[默认模式](../../../research/evidence/enemy-e3-a-20261211/config.json#L140)绑定空接战能力。御4飞行，无普攻，使用无人机转向和运动学刚体。[防护光环](../../../../packages/battle/src/content/enemies/mechanics/protective-aura.ts)使半径 2.5 内同阵营的其他普通单位和装置防御力 +300，地空均可。相同光环不叠加，可与[护障](../act28side/barrier-drone.md)的法抗加成共存。

入场、恢复生效时立即采样，之后每 Tick 检查接触。离开范围撤销该来源的加成，来源被沉默或离场时撤销其全部加成。依据[目标条件](../../../research/evidence/enemy-e3-a-20261211/config.json#L494)、[可沉默天赋](../../../research/evidence/enemy-e3-a-20261211/config.json#L643)与[光环配置](../../../research/evidence/enemy-e3-a-20261211/config.json#L1302)。
