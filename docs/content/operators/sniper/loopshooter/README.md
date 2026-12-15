# 回环射手（Loopshooter）

## 分支特性与一级模组

- 基础（已实现）：只有回旋投射物可用时才开始普通攻击；在途飞行与返程独立于攻击冷却或动作占用，普通出程伤害一次，返程不再次输出。依据 `character_table.char_4100_caper`、水灯心实际 BoomberangTrait／BoomberangAttackTrigger、[回收证据](../../../../research/evidence/loopshooter-return-20261209/README.md)。
- LPS-X（已实现）：逐笔攻击计算时若敌人落在来源当前 3×3 格邻近范围内，则 ATK 倍率为 1.1；`uniequip_002_brigid`／`uniequip_002_narant` 隐藏天赋 10 的 `atk_scale`，Holder 7246 的 CheckTargetInRange。以来源当前格范围和目标重叠判断，不以弹道当前位置或射程距离判断。
- LPS-Y（待支持）：娜仁图亚 `uniequip_003_narant.come_back_cnt=5,sp=1` 每累计五次回收回复 1 SP。计数寿命、成功回收定义、技能中的特殊返程及异常终结是否计数待核；不能直接把现有门禁安全解锁作为回收事件。

## 共享程序与边界

- [gate.ts](../../../../../packages/battle/src/content/operators/sniper/loopshooter/gate.ts) 的 `hooks`、`available`、`register`、`release` 依实际投射物 Ref 维护本部署实例的门禁；动作结束、技能切换不强制解除门禁。异常终结注销 Ref 防止永久锁攻是项目政策，不等于已证原生正常回收。
- [projectile.ts](../../../../../packages/battle/src/content/operators/sniper/loopshooter/projectile.ts) 的 `launch`、`output`、`advanceAge`、`fly`、`returnToSource`、`release` 提供登记、输出、寿命、往返运动和终结注销，`normalProjectile` 实现普通出程与返程。技能的弹跳、停留、路径、次数及返程参数按实际模式核实，不都沿用普通弹；水灯心 S1 在抵达时用[单步选择器](../../../../../packages/battle/src/content/common/chain.ts) 优先未访问者，历史、预算及回程归本弹体；来源离场不直接阻止出程，返程失去来源即停止。
- [targeting.ts](../../../../../packages/battle/src/content/operators/sniper/loopshooter/targeting.ts) 提供 `eligible`、`targets`；[attack.ts](../../../../../packages/battle/src/content/operators/sniper/loopshooter/attack.ts) 的 `slot`、`timing`、`behavior` 组合门禁、地空单目标、已核 30F 时序及锁定／重选政策，其他模式时序须据实际资源选择。
- [module.ts](../../../../../packages/battle/src/content/operators/sniper/loopshooter/module.ts) 的 `closeRangeAttack` 配置 X，复用 [狙击公共近距来源倍率](../../../../../packages/battle/src/content/operators/sniper/common/close-range.ts)，范围形状仍由分支绑定。

## 已接入干员

- [水灯心](brigid.md)（X）。

## 分支验收

- [L3 · loopshooter.test.js](../../../../../packages/battle/test/content/operators/sniper/loopshooter/loopshooter.test.js)：在途门禁跨攻击保留、终结精确释放、X 按邻近目标求倍率。
