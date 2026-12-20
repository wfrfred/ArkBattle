# 萨卡兹子裔责罚者、萨卡兹子裔惩戒者

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/main-13/sarkaz-bloodline-punisher/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-13/sarkaz-bloodline-punisher/unit.ts)支持卫戍协议 `V3_1_1` 非教学模式的 [`enemy_1362_dfat`](../../../research/evidence/enemy-e5-c-20261211/tables.json#L424)、[`enemy_1362_dfat_2`](../../../research/evidence/enemy-e5-c-20261211/tables.json#L456)，等级 0，步行。来自 REBORN 主题池，候选抽选与投放归模式层。

## 战斗行为

[普攻](../../../research/evidence/enemy-e5-c-20261211/config.json#L7431)与[StunAttack](../../../research/evidence/enemy-e5-c-20261211/config.json#L11070)均对阻挡者造成物理近战伤害。Attack 原长 45 帧，第 16 帧出手，Skill 原长 48 帧，第 17 帧出手，缩放上限均为 1。原表攻击力为 1200、1500，传入卫戍公共覆盖时为 900、1100。

技力初始 0，普通攻击每次释放回复 1，满 3 时下次攻击启动支付 3。技能没有额外冷却，技能轮不自行攻回。沉默阻止技能启动，保留满槽和普通攻击。技能命中在物理伤害前附加 4 秒可抵抗的眩晕。

[Holder 2970](../../../research/evidence/enemy-e5-c-20261211/config.json#L24476) 与轰击者共用。两型均未配置 `Attack.delay`，采用模板默认 0，非坠落死亡后立即沿原路线派生大君之赐或慷慨之赐。阻挡与减伤见[大君造物](../main-10/sarkaz-bloodline-warrior.md#大君造物)。

[玩法回归](../../../../packages/battle/test/content/enemies/main-13/sarkaz-bloodline-punisher.test.js)
