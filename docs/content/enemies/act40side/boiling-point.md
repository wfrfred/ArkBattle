# 鼎沸

[参数](../../../../packages/battle/src/content/enemies/act40side/boiling-point/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act40side/boiling-point/unit.ts)支持 `enemy_10054_cjhot`。卫戍协议 V3_1_1 非教学入口见[悬赏 enemyeffect_20_6](../../../research/evidence/enemy-e6-a-20261211/tables.json#L7606)。该配置在第 2 轮追加一名，实际抽选和投放由模式层负责。

[默认模式](../../../research/evidence/enemy-e6-a-20261211/config.json#L14266)不执行普攻，被阻挡时仍持续生效。常驻停顿免疫沿用标准 `sluggish` 竞争组，优先级 10。沉默不关闭光环或免疫。

[光环](../../../../packages/battle/src/content/enemies/act40side/boiling-point/talent.ts)对 [1.6 格](../../../research/evidence/enemy-e6-a-20261211/tables.json#L3334)内可选的普通地面敌对单位逐来源计时。接触满 1 秒后首次触发，此后每 30 Tick 一次。离开范围或来源退场撤销对应计时，再次进入重新等待。[模板 1850](../../../research/evidence/enemy-e6-a-20261211/config.json#L33903)先按当前攻击力的 100% 造成法术伤害，再按当前攻击力的 40% 施加灼燃损伤。两段独立，前段被抵挡仍有损伤。[回归](../../../../packages/battle/test/content/enemies/act40side/boiling-point.test.js)覆盖错时入场的两个来源。
