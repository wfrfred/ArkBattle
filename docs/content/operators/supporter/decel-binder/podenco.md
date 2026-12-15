# 波登可

## 支持范围

- `char_258_podego`，两技能、园丁及 DEC-X（`uniequip_002_podego`）全阶段；普通凝滞师攻击附停顿及模组回技归[分支](../../../../../packages/battle/test/content/operators/supporter/decel-binder/decel-binder.test.js)。
- DEC-X 按独立 range_id 固定格子区域，每 Effect Tick 检查存活、有空间存在、敌方阵营、具有 Ranked 能力的对象（presentEnemy）；不要求 Targetable、Layer、Hitbox，不因隐匿、迷彩或受选类别排除。普通攻击/治疗/S2 用当前 Range，不改 DEC-X 固定范围。依据 [CheckHasEnemyInRange 补核](../../../../research/evidence/enemy-in-range-20261206/README.md)。
- 验收：[波登可测试](../../../../../packages/battle/test/content/operators/supporter/decel-binder/podenco.test.js)。

## 关键机制与依据

- **园丁**：同阵营基础职业 SUPPORTER（非额外职业）、DEFAULT 合格友方含自身，增加攻击力，模组2/3 追加攻速。附着及出生时采样资格，之后暂时消失/禁选不重验，来源退场撤销。依据[资源绑定摘录](../../../../research/evidence/operator-memo-bindings-20261208/podenco.md)与 [静态 GlobalAura](../../../../research/evidence/eyjafjalla-20261129/talents/README.md)。
- **S1**：开启时取消旧模式，普攻替换为治疗当前 Range 内最低 HP 比例合格友方，含自身；普通攻击停顿附件不作用于疗愈。依据[资源绑定摘录](../../../../research/evidence/operator-memo-bindings-20261208/podenco.md)。
- **S2·孢子云**：独立瞬发施法，需攻击范围内可选敌人，释放前丢失目标则向输入位置发射；到达固定中心半径0.9、持续5～6秒。云内地空 DEFAULT 目标（忽略迷彩、非隐匿）首次进入即时伤害，各自间隔1秒，连续停留5～6段；持续停顿、沉默，离区/云结束撤销，短离重进恢复控制但保留上次伤害间隔。BUFF／RANGED／ARTS 伤害，取来源实时 ATK，离场后缓存发射攻击力/选择身份；云不依赖来源在场。独立施法与当次激活精确配对，启动失败、完成或中断只终结对应轮次。完成施法即恢复 SP 接收、外源充满可立即再施法，非普通攻击冷却。依据[资源绑定摘录](../../../../research/evidence/operator-memo-bindings-20261208/podenco.md)及 [Case 38](../../../../research/cases/38-damage-classification-and-permissions.md)。

## 取舍与未核实项

- 原生 DEC-X 0.2秒轮询且不检查消失标志，项目明确排除逻辑不在场、按根格查询，不模拟多根格、轮询节流和首次等待。原生短于1秒的重复接触分支未单独反编译；按配置参数独立维护接触与间隔。动画与弹速见[资源绑定摘录](../../../../research/evidence/operator-memo-bindings-20261208/podenco.md)。
