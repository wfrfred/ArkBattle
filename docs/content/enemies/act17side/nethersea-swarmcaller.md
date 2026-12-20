# 深溟巢涌者与富营养的巢涌者

[参数](../../../../packages/battle/src/content/enemies/act17side/nethersea-swarmcaller/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act17side/nethersea-swarmcaller/unit.ts)支持卫戍协议 V3_1_1 非教学 DOT 候选 [`enemy_1234_dsubrl`、`enemy_1234_dsubrl_2`](../../../research/evidence/enemy-e3-b-20261211/tables.json#L5360)，等级 0，均未列静态出生。后者列入 11 个模式的 inactive 名单，候选过滤由模式层处理。

Default 绑定 EmptyAnimatedAbility，没有普攻。[接触光环](../../../research/evidence/enemy-e3-b-20261211/config.json#L15038)采用数据库半径 1.6，未按基础碰撞体 0.5 缩小。地面和空中普通敌对目标各自从进入起计时，每满 30 帧按来源当前攻击力造成一次法术伤害，允许多个来源独立施加。离开、光环停用或来源退场时清除对应附着。

[神经损伤被动](../../../research/evidence/enemy-e3-b-20261211/config.json#L13346)在生命伤害输出阶段按当前攻击力的 5% 施加，发生在目标护盾之前。法伤不触发受击回技。[另一被动](../../../research/evidence/enemy-e3-b-20261211/config.json#L14124)提供 50% 状态抵抗和标准停顿免疫，其他减速仍可生效。上述[被动](../../../../packages/battle/src/content/enemies/act17side/nethersea-swarmcaller/talent.ts)不因沉默停用。见[独立首跳和护盾回归](../../../../packages/battle/test/content/enemies/act17side/nethersea-swarmcaller.test.js)。
