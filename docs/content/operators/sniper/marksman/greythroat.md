# 灰喉

## 支持范围

- 两个常规技能、精英天赋及 MAR-Y（`uniequip_002_swllow`）全阶段；普通高台部署、返费。
- MAR-Y 隐藏天赋10独立于顺风，范围内地面敌人加攻速，普通禁选不影响存在性判断（`[uc]equips.77da25.ab` 的 `swllow_equip_1_{1,2,3}_p1` TargetValidator 的 `ignoreTargetFree=true`，逻辑在场仍为必要条件）；[速射手分支](../../../../../packages/battle/test/content/operators/sniper/marksman/marksman.test.js)。
- 验收：[灰喉测试](../../../../../packages/battle/test/content/operators/sniper/marksman/greythroat.test.js)。

## 关键机制与依据

- **S1 与顺风**：下一次实际攻击机会发动一个储能，二连射各次伤害独立判定暴击（倍率进入来源公式），不共享本轮随机结果；黑板 cnt 为储能次数，不是射击段数。激活后锁定目标，与普攻共享攻击槽、间隔、会话，结束或取消结束本轮激活。依据 [PRTS](https://prts.wiki/w/灰喉)、原表及[资源绑定摘录](../../../../research/evidence/operator-memo-bindings-20261208/greythroat.md)。
- **S2**：持续技能开启时按准备阶段采样三连射配置；各段共享本轮锁定目标，独立生成弹道，首段 RELEASE、后续 OUTPUT，一轮 ACTION 回复至多一次；取消不再发射后续弹道。普攻及两技能都优先空中。依据[资源绑定摘录](../../../../research/evidence/operator-memo-bindings-20261208/greythroat.md)。

## 取舍与未核实项

- 普通攻击首轮有 Begin，连续轮只有 Loop；普通首轮在起手结束按当时攻速采样 Loop、受初始总预算约束，其余轮开始时采样，不再随攻速修改；空闲无目标或取消后重启 Begin。技能各轮没有 Begin。具体帧及缩放上下限见[资源绑定摘录](../../../../research/evidence/operator-memo-bindings-20261208/greythroat.md)。S1 对原生会话边界、S2 技能启动等待未核实；S2 切换中断旧执行并清冷却，保持项目约定。
