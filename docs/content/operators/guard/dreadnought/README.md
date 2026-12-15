# 无畏者（Dreadnought）

## 分支特性与一级模组

- 基础阻挡 1，普通单目标地面近战物理攻击，优先自身正在阻挡的合格对象。支援机械 Castle-3（`char_286_cast3`）另有部署数量豁免和超长再部署时间，尚未接入。
- **DRE-X** 在每笔来源公式中检查目标。目标被任意单位阻挡，或自己正在阻挡其他单位，攻击倍率就乘一次 `atk_scale`（1.15）。临光和耀阳分别读取本体与 TOKEN 部件。该条件独立于临光 S3 的伤害类型。[Case 61](../../../../research/cases/61-dreadnought-block-and-sword.md)
- **DRE-Y** 每次部署可赢得一次普通致命干预。有效不死或更早的干预已救下宿主时保留次数。胜者先以 1 HP 固定本笔实损，再应用最大生命最终倍率 0.4、攻速 +30，按新上限直接回复，保留部署、阻挡和技能。显式移除不触发。[Case 61](../../../../research/cases/61-dreadnought-block-and-sword.md) · [生命提交](../../../../architecture/vitality.md)

## 共享程序与边界

- 基础阻挡使用标准 Blocker；普通近战沿用 [melee / hasMelee](../../../../../packages/battle/src/content/common/targeting.ts)。
- [近战攻击会话](../../../../../packages/battle/src/content/operators/guard/dreadnought/session.ts) 为玫兰莎和斯卡蒂组合单目标近战物伤、转向及[连续攻击起手](../../../../../packages/battle/src/content/common/actions/session.ts)。两人分别提供自己的 ThreePart 时序，斯卡蒂切换形态时额外重置对应攻击。耀骑士临光直接使用普通近战工厂。[Case 07](../../../../research/cases/07-action-timing-and-animation.md)
- [module.ts](../../../../../packages/battle/src/content/operators/guard/dreadnought/module.ts) 提供 X 的 `blockedAttack` 与 Y 的 `resolveRebirth`、`rebirth`。Y 的优先级和恢复后的专属行为由干员装配，二、三级天赋升级留在各自内容中。

## 已接入干员

- [玫兰莎](melantha.md)（无模组）。
- [斯卡蒂](skadi.md)（S1–3、深海猎人编队、DRE-X/Y 全阶段）。
- [耀骑士临光](nearl-the-radiant-knight.md)（S1–3、耀阳、DRE-X/Y 全阶段）。

## 分支验收

- [无畏者 L3](../../../../../packages/battle/test/content/operators/guard/dreadnought/dreadnought.test.js) 验证双向阻挡资格随关系变化、免死竞争、实损与恢复、再次致命和重新部署。
- [攻击会话代表](../../../../../packages/battle/test/content/actions/session.test.js) 验证首轮、续轮、失去目标和取消重入。[Roster](../../../../../packages/battle/test/content/operators/roster.test.js) 负责接入冒烟。
