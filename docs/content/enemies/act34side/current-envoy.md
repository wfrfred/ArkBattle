# 复核洋流使者

## 甲壳处决与强化

`enemy_1438_dspred` 在初态搜索半径 0.35 内带有效 `trap_156_dsshell_passive` 的对侧目标。[选择器](../../../research/evidence/enemy-e6-c-20261211/config.json#L18865)允许地空两层，忽略普通不可选中，按仇恨取一只。沉默时不主动发动。

[技能 0](../../../research/evidence/enemy-e6-c-20261211/config.json#L19253)动画键为空，初始冷却为零。[模板 4518、4509](../../../research/evidence/enemy-e6-c-20261211/config.json#L30052)以所选甲壳为来源，清除发作中的麻痹并强制启动技能 1。[行动](../../../../packages/battle/src/content/enemies/act34side/current-envoy/execution.ts)将这两步合并为一次锁定与施法，抢占普攻，技能 1 至多启动一次。[技能 1](../../../research/evidence/enemy-e6-c-20261211/config.json#L19474)绑定 Skill，配置 2.6 秒，客户端 26-11-27 原长 78 帧、缩放上限 1，等待攻击事件但未见对应事件。项目取动作结束释放，受时间减速影响。

[模板 4507](../../../research/evidence/enemy-e6-c-20261211/config.json#L29951)在释放时复查锁定甲壳的被动身份。目标仍存活且标记有效才直接处决，并由[模板 4524](../../../research/evidence/enemy-e6-c-20261211/config.json#L30248)切换强化形态。生命上限增加 70%，攻击力增加 40%，沿用上限变化时的生命比例规则。目标提前消失、标记失效或施法中断均不强化。

## 受阻与卫戍入口

[本体](../../../../packages/battle/src/content/enemies/act34side/current-envoy/unit.ts)地面步行，初态主动攻击绑定 NeverTrigger，受阻仍有物理近战。强化前后 Attack 与 B_Attack 均为 64 帧，第 22 帧释放，缩放上限 1，复用同一接战攻击。

卫戍 [h07_04](../../../research/evidence/enemy-e6-c-20261211/tables.json#L13064) 与 [h07_04_s](../../../research/evidence/enemy-e6-c-20261211/tables.json#L13311) 合计六次出兵。未见甲壳静态投放，[饲育者](nucleus-breeder.md)的卫戍覆写也关闭微核沉积者分支。[验收](../../../../packages/battle/test/content/enemies/act34side/current-envoy.test.js)以基库饲育者派生的甲壳验证条件交互，未为卫戍关卡添加甲壳。
