# 游击手（Supportive Ranger）

当前原表仅有[冻河](toska.md)。按 [Case 102](../../../../research/cases/102-tocka-trigger-effects.md) 与[原始绑定](../../../../research/evidence/b6-skirmisher-20261211/README.md)，高台定向部署、地面、挡一，普通攻击对地空，按仇恨选择单体发射物理追踪弹。无上线模组。

- [分支攻击](../../../../../packages/battle/src/content/operators/supporter/supportive-ranger/attack.ts)负责普通敌方候选与物理追踪弹命中结算。起手、续轮、强化及技能攻击由冻河绑定，连续动作使用[攻击会话](../../../common/README.md)。
- 特性允许使用触发型效果。三种效果的宿主资格、触发事件和来源依赖各异，未发现需要跨干员竞争的统一状态。冻河的施加与触发通知由个人天赋处理。
- [分支验收](../../../../../packages/battle/test/content/operators/supporter/supportive-ranger/supportive-ranger.test.js)覆盖普通攻击，[冻河验收](../../../../../packages/battle/test/content/operators/supporter/supportive-ranger/toska.test.js)覆盖专属效果。
