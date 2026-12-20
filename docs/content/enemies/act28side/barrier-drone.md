# 护障、护障·P

[参数](../../../../packages/battle/src/content/enemies/act28side/barrier-drone/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act28side/barrier-drone/unit.ts)支持 [`enemy_1355_mrfly`](../../../research/evidence/enemy-e3-c-20261211/tables.json#L2367)、[`enemy_1355_mrfly_2`](../../../research/evidence/enemy-e3-c-20261211/tables.json#L2573) 等级 0。卫戍协议 V3_1_1 非教学有[普通型特殊敌候选](../../../research/evidence/enemy-e3-c-20261211/tables.json#L4573)。护障·P 虽有[随队配置](../../../research/evidence/enemy-e3-c-20261211/tables.json#L4717)，仍受[模式禁用名单](../../../research/evidence/enemy-e3-c-20261211/tables.json#L4765)限制，另有[战术特训](../../../research/evidence/enemy-e3-c-20261211/tables.json#L4275)在下场追加三只。实际投放归模式层。

两型都飞行，使用标准转向和运动学刚体。默认模式仅绑定空接战能力，未选中的近战节点不产生普攻。[防护光环](../../../../packages/battle/src/content/enemies/mechanics/protective-aura.ts)使半径 2.5 内同阵营的其他普通单位及装置法术抗性 +30，地空均可。两型的 [`add_magicdef`](../../../research/evidence/enemy-e3-c-20261211/config.json#L13575) 使用[同一竞争组](../../../research/evidence/enemy-e3-c-20261211/config.json#L13833)，互相受益，多来源不叠加。

[天赋](../../../research/evidence/enemy-e3-c-20261211/config.json#L13300)入场、解除沉默时立即按[目标条件](../../../research/evidence/enemy-e3-c-20261211/config.json#L13406)采样，此后每 Tick 复查接触。离开、沉默或来源离场均撤销对应加成，其他仍覆盖该目标的来源继续有效。见[两型交叠回归](../../../../packages/battle/test/content/enemies/act28side/barrier-drone.test.js)。
