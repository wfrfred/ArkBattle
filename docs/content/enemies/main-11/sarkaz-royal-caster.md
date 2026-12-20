# 萨卡兹王庭军精锐术师

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/main-11/sarkaz-royal-caster/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-11/sarkaz-royal-caster/unit.ts)支持卫戍协议 V3_1_1 非教学敌人 `enemy_1275_dwlock_2`，按等级 0 核验。ELEMENT 候选中有此 ID，11 个模式将其列入 inactiveEnemyKey，另 14 个未列。未列禁用不能证明实际抽中。这里只实现本体，未验证动态抽选与整关出生。

## 战斗行为

[普攻](../../../../packages/battle/src/content/enemies/main-11/sarkaz-royal-caster/action.ts)和接战共用法术追踪弹，弹速 10，寿命 10 秒。Attack 长 40 帧，第 23 帧发射，缩放上限 1。普通 Trigger 的固定圆半径 2.2，死亡之眼 Trigger 半径 2.5。阻挡时普攻优先阻挡者。命中附加攻击力 25% 的凋亡损伤。

[死亡之眼](../../../../packages/battle/src/content/enemies/main-11/sarkaz-royal-caster/skill.ts)初始 10 秒，冷却 24 秒，未阻挡或接战时均可优先发动。技能不消耗 SP，按[敌人技能时钟](../../../research/cases/08-action-eligibility-and-interruption.md)独立计时，从施放结束或中断时重置。沉默限制启动。施法期间按本轮执行引用挂沉默反制，结束时撤销。锁定一名地面或空中目标，前置 18 帧，链速 8，附着后每秒对同一人造成 40% 攻击力的法术持续伤害。目标离场、消失或施法中断会断链，停止后续结算。完成时以目标为中心选十字五格，施加攻击力 200% 的凋亡损伤。

[锁链调用记录](../../../research/evidence/enemy-e3-c-20261211/native-methods.json)与序列配置可确认锁人、每秒间隔、8 秒寿命及结束等待。Skill_Begin / Loop / End 分别为 20、30、35 帧，均无攻击事件。按前置而非 Begin 长度发链，项目取接触首跳、从发射算寿命，正常失效后等待 20 帧结算终段，以 35 帧收尾。按 PRTS 终段仅附加损伤，未将链段倍率复用于终段生命伤害。首末跳和终段具体帧未作实机校准。未见适用的 OUT_OF_GROUND 来源，飞行不作为断链条件。

## 证据与验收

[图鉴、原表和活动关联](../../../research/evidence/enemy-e3-c-20261211/tables.json#L104) · [能力与弹道配置](../../../research/evidence/enemy-e3-c-20261211/config.json#L638) · [调查记录](../../../research/evidence/enemy-e3-c-20261211/README.md) · [PRTS · 萨卡兹王庭军精锐术师](https://m.prts.wiki/w/萨卡兹王庭军精锐术师) · [真实 ID 回归](../../../../packages/battle/test/content/enemies/main-11/sarkaz-royal-caster.test.js)

动作按客户端 26-11-27 实际模式绑定的 Spine 动画折算，每秒 30 Tick。文中帧数从起手计，缩放前取整。
