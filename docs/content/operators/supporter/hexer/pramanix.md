# 初雪

## 支持范围

- `char_174_slbell`，S1/S2、两项天赋及 UMD-X（`uniequip_002_slbell`）全部阶段。
- 削弱者普通法术攻击，一级模组命中施加限时虚弱（同名效果竞争）；基础属性由标准解析装配。
- 验收：[削弱者分支](../../../../../packages/battle/test/content/operators/supporter/hexer/hexer.test.js)、[初雪](../../../../../packages/battle/test/content/operators/supporter/hexer/pramanix.test.js)。

## 关键机制与依据

- **T1**：在射程内建立接触，再按宿主实际 HP 比例轮询，低于原表 `hp_ratio` 时挂独立共组脆弱，恢复到阈值或离开范围时解除。原生 `weak[aura]` 的派生 `weak[inf]` 对应此两层关系，0.03s 检查周期近似每 Tick。
- **T2**：解锁后普通与 S2 攻击的名单上限由 `attack@max_target` 提供；X2/X3 目标各自概率寒冷，参数来自天赋覆盖。
- **[S1](../../../../../packages/battle/src/content/operators/supporter/hexer/pramanix/s1.ts)**：技能期间使用直接法术攻击形态，名单上限由技能参数提供，射程内地空敌人的攻速获得直接加算修正；接触结束或技能到期移除。
- **[S2](../../../../../packages/battle/src/content/operators/supporter/hexer/pramanix/s2.ts)**：范围内敌方 DEF、RES 获得最终乘区减益；与普攻伤害结算及 T1 血线控制独立。实际 Skill/Passive 的两个属性 Modifier 均采用 formulaItem 3。S1/S2 接触效果均声明独立角色来源，按来源 Card（无 Card 按 Unit Ref）分区竞争；与 T1 同名共享接触控制器不同。
- **UMD-X**：使用原表 trait override 的 `atk`、`duration`。使用 [Core 标准虚弱](../../../../architecture/effect.md#标准属性效果)，将原表负降攻数值转为正比例，跨来源按最高比例竞争；见 [PRTS](https://prts.wiki/w/初雪)。

## 取舍与未核实项

- 默认攻击绑定追踪投射物 `projectile_slbell`（速度 6 格/s，最长 10s），普通起手释放 35F/15F（30F/s），缩放上限 1；两技能绑定无动画事件的直接法术攻击，固定 0.5s 释放前等待，使用实际攻击周期。技能模式切换沿项目标准取消/清钟规则。
- 普通攻击、技能及模组的资格以现有显式目标和伤害请求契约表达；未进一步闭合原生概率判定与罕见攻击取消的全部内部事件顺序，按逐实际有效攻击输出目标独立抽样，不用预判命中列表挂寒冷。
