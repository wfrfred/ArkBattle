# 临时收音师

[参数](../../../../packages/battle/src/content/enemies/act43side/temporary-sound-engineer/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act43side/temporary-sound-engineer/unit.ts)支持卫戍协议 V3_1_1 非教学[条目 E18_1](../../../research/evidence/enemy-e6-a-20261211/tables.json#L7336) 的 `enemy_10094_crstf`，按[等级 0 步行配置](../../../research/evidence/enemy-e6-a-20261211/tables.json#L5174)读取沉默免疫及 `ep.ep_damage_ratio`。条目投放由模式层决定。

[近战普攻](../../../research/evidence/enemy-e6-a-20261211/config.json#L24272)只选择阻挡者，造成单体物理伤害。客户端 26-11-27 的 Default 模式 `_combat` 映射 Attack，原长 30 帧，第 11 帧释放，映射速度和缩放上限均为 1。普攻自身的元素类型为 0。

[被动实例](../../../research/evidence/enemy-e6-a-20261211/config.json#L25141)绑定[模板 1977 的事件 11](../../../research/evidence/enemy-e6-a-20261211/config.json#L35022)。[来源输出程序](../../../../packages/battle/src/content/enemies/act43side/temporary-sound-engineer/hook.ts)在 HP 公式完成、目标接收前检查收音师身上的 `env_act43side[shooting]`。若无生效中的摄影标记，向本次目标施加当前攻击力 20% 的神经损伤。后续抵挡物理伤害不会撤销损伤。摄影期间只停用附伤，物理攻击照常结算。

[本模式未见摄影环境生产者](../../../research/evidence/enemy-e6-a-20261211/README.md#L11)。[定向回归](../../../../packages/battle/test/content/enemies/act43side/temporary-sound-engineer.test.js)以同名标记验证条件分支和两笔输出顺序，未接入摄影机。
