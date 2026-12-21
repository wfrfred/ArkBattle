# 量变之械

[构造](../../../../packages/battle/src/content/enemies/act3autochess/swarm-machine/unit.ts)支持 [enemy_9028_acfncb 等级 0](../../../research/evidence/enemy-e1-c-20261211/tables.json#L2086)。[回归](../../../../packages/battle/test/content/enemies/act3autochess/swarm-machine.test.js)在测试地图装入 h07_08、h08_04 及两者 _s 的真实左右分支，直接调用单次出生入口。普通 HP 4500、ATK 570，[强化关覆写](../../../research/evidence/enemy-e1-c-20261211/tables.json#L9315)为 6000、610。父械的弹道、伤害通知与洪流选人另验。

## 出生与路线

[召唤](../../../../packages/battle/src/content/enemies/act3autochess/swarm-machine/summon.ts)接收受击者实际坐标。[普攻](../../../research/evidence/enemy-e1-c-20261211/holder.json#L1491)取最近可步行格中心。[洪流](../../../research/evidence/enemy-e1-c-20261211/holder.json#L1299)对单个施法目标取正交四邻，限可步行、可近战部署的低地，打乱后每格一只，允许已有角色，缺格不补。未单独模拟隐藏地块标记。

按 [4400](../../../research/evidence/enemy-e1-c-20261211/holder.json#L1082) 和 [Case 31](../../../research/cases/31-route-operations-and-state.md)，新生根列在父械左侧取 left_acfncb，同列或右侧取 right_acfncb。只读首个 Spawn 的已合并定义和路线，缺模板不出生。先 MOVE 至受击者实际位置，再走原路线至左 (1,0) 或右 (15,0) 出口，坐标按列、行。按 [Case 109](../../../research/cases/109-stronghold-enemy-mechanism-contracts.md) 分开处理登记，分支不激活，子体不等待波次或终局，不计击杀和完成数，漏怪扣 1。回归以双侧短程漏怪和洪流逆出口趋近验证。

自定义分支含巡逻时，Core 的 `GOTO.index` 是从 0 开始的检查点绝对下标。前插 MOVE 后仅将子体路线中的跳转下标加 1，原分支不变，巡逻不再经过这次趋近。

不可直达时采用距目标最近的可达格中心，等距按行、列递增取首个。此为项目取舍，原生平局与不可达回退未独证。高台场景验证出生落点、后续离场与洪流缺格。

## 接战与首击

[Prefab](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L11819) 与本批动画采样对应 Born → Start，按入场后 30 Tick 暂停主动移动和攻击处理。仅攻击阻挡者，物理近战，Attack 第 23 帧释放、全长 75 帧，无动画缩放上限。

[首次输出](../../../../packages/battle/src/content/enemies/act3autochess/swarm-machine/talent.ts)按 [4373、4374](../../../research/evidence/enemy-e1-c-20261211/holder.json#L2722) 和 [沉默配置](../../../research/evidence/enemy-e1-b-20261211/config.json#L35000) 处理。event11 在防御结算后乘 FirstAtkDouble.damage_scale 并立即消费，后续护盾拦截也不返还。沉默禁用加倍，event21 仍在成功输出后移除增益。回归用强化子体对 100 防御的阻挡者验证首击 1020、后续 510，以及护盾和沉默两条消费路径。
