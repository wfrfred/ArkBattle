# 潜水员

[参数](../../../../packages/battle/src/content/enemies/act12side/diver/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act12side/diver/unit.ts)支持卫戍协议 V3_1_1 非教学 ELEMENT 候选 [`enemy_1158_divman`](../../../research/evidence/enemy-e3-b-20261211/tables.json#L991)，等级 0。顶层关卡未列静态出生，搭配的控潮术师由模式投放。

[潜水被动](../../../research/evidence/enemy-e3-b-20261211/config.json#L855)只压制默认水蚀。[现有水域](../../../../packages/battle/src/content/terrain/effects.ts)把伤害、攻速和移速惩罚放在同一效果中，[潜水员](../../../../packages/battle/src/content/enemies/act12side/diver/talent.ts)限制其启用，保留未激活的接触实例作为水中标志。每 6 帧检查一次，入水后攻击力倍率加 40% 并获得标准隐匿。攻击不显形，受阻立即显形，解除阻挡 3 秒后恢复，期间再次受阻会取消恢复。离水在下一次检查撤掉加攻、隐匿和恢复等待。其他来源的环境伤害照常结算。

两模式均对阻挡者或 1.9 范围内地面目标发射物理追踪弹 `projectile_enemy_divman`，速度 10 格/秒，寿命 5 秒。26-11-27 客户端 Default 的 Attack 映射 Attack01，Swim 的动画替换将 Attack 转到 Attack_2 再映射 Attack02。[普攻](../../../../packages/battle/src/content/enemies/act12side/diver/action.ts)起手时取对应原长 25 或 29 帧，均第 14 帧释放，缩放上限 1。跨水边界的在执行轮保留起手时序，原生同帧切换顺序未单独核实。见[水域与隐匿回归](../../../../packages/battle/test/content/enemies/act12side/diver.test.js)。
