# 温顺的武装大驮兽

[参数](../../../../packages/battle/src/content/enemies/act33side/docile-armed-burdenbeast/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act33side/docile-armed-burdenbeast/unit.ts)支持 [`enemy_1415_mmkabi_2`](../../../research/evidence/enemy-e6-c-20261211/tables.json#L15) 等级 0。卫戍协议 V3_1_1 非教学入口为悬赏 `enemyeffect_16_4`，限 `_2`。

默认步行，占用 1 阻挡数，免疫沉默。Default 只对阻挡者进行单目标物理近战。Stun 模式的 Combat 为空。

[调查边界](../../../research/cases/114-enemy-devour-counted-damage-and-transfer.md)限定到本模式可达行为。稳固锁链触发的 RopeTriggerAbility 才能切换到私有摔倒模式，期间缴械、不可阻挡并禁移动，1.3 秒后对周围 2 格内的其他地面友方造成攻击力 2 倍的物理伤害，限制持续 10 秒，冷却 12 秒。本模式未见该设备或等效生产者，未挂载这条条件分支。普通眩晕、阻挡或失衡不能触发摔倒。

[客户端 26-11-27 的能力绑定](../../../research/evidence/enemy-e6-c-20261211/config.json#L12212)与 Spine 时间按每秒 30 Tick 折算，普攻动画长 61 Tick，第 35 Tick 释放，缩放上限 1。
