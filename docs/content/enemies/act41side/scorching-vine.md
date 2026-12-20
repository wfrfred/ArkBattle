# 灼藤

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act41side/scorching-vine/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act41side/scorching-vine/unit.ts)支持卫戍协议 V3_1_1 非教学池的 `enemy_10067_ftsjc`。见 [ELEMENT 特殊敌人与各模式停用表](../../../research/evidence/enemy-e3-a-20261211/tables.json#L4882)。多人趣味、普通和单人趣味、1 至 8 阶停用，多人高难与深渊及单人 9 至 20 阶未列为停用。[共享模板](../../../research/evidence/enemy-e3-a-20261211/tables.json#L14429)覆写攻击为 400，数据库等级 0 为 800，构造时沿用入口实际传入的覆写。

## 关键机制与依据

[首击](../../../../packages/battle/src/content/enemies/act41side/scorching-vine/action.ts)前每 0.1 秒增加攻击，50 秒达到 +200% 上限。Combat 使用 Attack，原长 40 帧、第 22 帧释放，缩放上限 1。主目标为阻挡者，承受一次法术伤害和攻击力 25% 的灼燃损伤。[Holder 1885 至 1887](../../../research/evidence/enemy-e3-a-20261211/config.json#L14163)以主目标位置的 x-4 九宫格筛敌对普通地空单位，排除主目标，追加近战法术溅射和同倍率灼燃损伤。首轮输出后解除蓄攻，后续单体法伤附带 20% 灼燃损伤。前摇取消保留蓄攻。

[点燃光环](../../../../packages/battle/src/content/enemies/act41side/scorching-vine/igniter.ts)给同侧具备 `enemy_ftsjc[can_burn]` 的普通地面目标施加 [burn_mark](../../../research/evidence/enemy-e3-a-20261211/config.json#L4030)，由[卷心籽](cabbage-seed.md)检查并切换模式。

## 边界

实际 AuraAbility 和校验器未给出额外空间半径。当前按全场同侧合格目标处理，准确空间范围未实测。随队普通型为卷心籽，精英型为灼藤本身，随队名单由模式层投放。

[玩法回归](../../../../packages/battle/test/content/enemies/act41side/scorching-vine.test.js)
