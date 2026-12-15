# 灵知

## 支持范围

- `char_206_gnosis`，普通战斗合法精英阶段、等级、信赖和潜能，S1～S3 各 1～10 级，UMD-X / UMD-Y / ISW-α 各三级（`uniequip_002_gnosis` 至 `uniequip_004_gnosis`）。无专属召唤物。
- [参数](../../../../../packages/battle/src/content/operators/supporter/hexer/gnosis/parameters.ts) 读取[原表](../../../../research/evidence/b6-hexer-20261211/tables.json)。ISW-α 在普通战斗保留面板、常规天赋，不启用模式专属周期伤害、全场累积脆弱或技能联动。
- 验收见[削弱者](../../../../../packages/battle/test/content/operators/supporter/hexer/hexer.test.js)与[灵知](../../../../../packages/battle/test/content/operators/supporter/hexer/gnosis.test.js)。

## 关键机制与依据

- [坚冰](../../../../../packages/battle/src/content/operators/supporter/hexer/gnosis/talent.ts) 从精一开始，普攻、S1 两弹和 S3 期间的攻击逐枚命中先挂标准寒冷。范围内任意来源的有效寒冷或冻结分别给出普通脆弱，冻结档更强。两档均以标准组件参与竞争，离开失效。UMD-X 高阶强化两档，一级特性监听实际来源出伤，含 S2 与 S3 终结。见[Case 100](../../../../research/cases/100-gnosis-cold-freeze-and-fragility.md)。
- 殊途同归在精二落地 10 秒后一次开启全场光环。含自身及后入场的 `kjerag` 友方获得标准抵抗，Y2/Y3 另给加算攻击力。退场撤销，下一次部署重新等待。一级模组见[分支契约](README.md)及[实际组件](../../../../research/evidence/b6-hexer-20261211/prefabs.json)。
- [S1 高速思考](../../../../../packages/battle/src/content/operators/supporter/hexer/gnosis/s1.ts) 为自回自动替代。与普攻共用时钟，单目标首发前失效按公共规则退费。普通 Attack 38F/14F，Skill 25F/11F，缩放上限 1；第二发按 0.2 秒乘缩放独立量化，忽略第二动画事件。两弹同轮命中、各自附冷，等待在途弹失效。见[Case 07](../../../../research/cases/07-action-timing-and-animation.md)与[动画](../../../../research/evidence/b6-hexer-20261211/animations.json)。
- [S2 零度爆发](../../../../../packages/battle/src/content/operators/supporter/hexer/gnosis/s2.ts) 自回手动，须有目标。扣费前按两份充能判档，随后清空余量并重置回复相位。两档均锁定全体地空名单，35F/13F 按攻速缩放，逐人先施状态再造成法伤。普通档施加一份寒冷。蓄力档对已有有效寒冷或冻结免疫者同样施加一份寒冷，其余施加可抵抗直冻，冻结 Anti 拒装后无回退。见[技能机制](../../../../research/cases/09-skill-mechanisms-and-requirements.md)及[实际节点](../../../../research/evidence/b6-hexer-20261211/holder.json)。
- [S3 失温症](../../../../../packages/battle/src/content/operators/supporter/hexer/gnosis/s3.ts) 可空开。加攻速，每次释放优先寒冷未冻、其他未冻、已冻，再按仇恨取两人。每次接触首次有效冻结时添加永久 `frozenHolder`，原有冻结独立计时。反制清除后同一次接触不重装，离开或技能结束撤去本光环。
- 正常结束打断普攻、重设冷却，FinalAttack 起手在撤去维持前锁定有效冻结的全体合法目标。End 20F/13F，逐人法伤，短暂 `clear_freeze` 到期清除所有来源的 Holder。受控无法执行时无伤害和清洗，光环仍退出。见[收尾证据](../../../../research/cases/100-gnosis-cold-freeze-and-fragility.md#s3-维持冻结和终结)。

## 取舍与未核实项

- 寒冷变化按 Tick 与受伤接收前同步，冻结随标准状态启停协调。S3 的 10F Begin 和无攻击事件的 80F Loop 属三段动画，未另加付费前等待。独立攻击按攻速周期预算超时释放，末段按 End 事件，未追逐帧竞态。
- 依[标准冻结](../../../../architecture/effect.md#寒冷与冻结)保留已消费的寒冷根和未到期的直冻根。直冻有效时持续提供非叠加的 −15 法抗，省略原生属性子项清洗至重建的可能空窗。
