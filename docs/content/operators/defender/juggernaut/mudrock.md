# 泥岩

## 支持范围

- `char_311_mudrok`，不屈者；两项天赋、绝食、S1/S2/S3、X 模组（`uniequip_002_mudrok`）全部阶段。Y 尚未接入。S1 为常规防御强化，不切换攻击模式。
- 验收：[泥岩测试](../../../../../packages/battle/test/content/operators/defender/juggernaut/mudrock.test.js)。

## 关键机制与依据

- **天赋一·护盾**：盾层与充能持续存在，充能按固定步长累计有效 Tick。满层暂停、首次破盾开始完整充能，未满层再次破盾不中断余量，停用与恢复接续计时。成功抵挡才扣盾、自疗（当前有效 MaxHP）及获得 X 模组额外 SP。依据 [盾层与充能](../../../../research/evidence/effect-recharge-and-contact-20261206/README.md#泥岩)、[抵挡权限](../../../../research/cases/38-damage-classification-and-permissions.md#抵挡及屏障)。
- **天赋二·萨卡兹减伤**：根据当次伤害来源的 `sarkaz` FilterTag 减伤，与护盾有效与否及分支 X 阻挡来源减伤独立，仅修改未取消的 NORMAL 数值。依据 [标签机制](../../../../research/cases/36-unit-classification-and-combat-tags.md#22-泥岩来源敌人的萨卡兹标签)与[接收阶段配置](../../../../research/evidence/reception-stages-20261115/content/programs.json)。
- **S2·岩崩锤**：受击回复的机会驱动反击，有合格目标才支付 SP，发动中断普攻并清冷却；独立根动作释放时选择范围内合格地面目标并采样当前攻击力，先按有效 MaxHP 自疗、后输出多目标物理伤害与眩晕，已经发动但释放时无合格目标仍自疗。根动作结束才恢复 SP 资格，不以表中零时长立即结束；动作与 Activation 的取消只作用于本轮对应实例。依据 [攻击绑定与等待](../../../../research/cases/33-targeting-and-targetable-pipeline.md#64-普通攻击与泥岩-s2-的实际绑定和等待)、[根动作时序](../../../../research/cases/07-action-timing-and-animation.md)。
- **S3·秽壤的血脉**：闭锁期间无敌、不能行动或阻挡，具有眩晕/冻结/沉默反制并减速范围内地空敌人，保留天赋护盾；醒来一次性眩晕地面敌人，继而按当前阻挡容量（至少一）进行强化多目标攻击，结束切回常态。依据 `mudrok_s_3[sheltering]`、`mudrok_s_3`（实际技能配置，见[原配置定位](../../../../research/evidence/operator-memo-bindings-20261208/mudrock.md)）及 [S3 选择器原件](../../../../research/evidence/targeting-selector-followup-20261129/mudrock-character.json)。

## 取舍与未核实项

- 护盾沿用标准伤害接收和取消权限，可抵挡 FIXED 与环境伤害；不扩展至 LOSS、直接生命调整或零量。受击回复不因随后抵挡回滚，S2 对目标独立抽样晕眩，见[战术政策](../../../../architecture/semantics.md)。
- S2 依原生根预算和子能力语义，在项目同一释放 Tick 完成自疗及出伤；原生子协程零等待后的具体恢复帧未实机核实。S2、S3 特殊作用区域独立于普攻 Range；S3 普通光环按敌方区域接触维护（减速 Buff 按来源卡牌独立 DEFAULT 分组）：入场检验地空普通目标资格（不受迷彩影响），失败逐 Tick 重试；接触成立后资格变化或子项被移除均不重建接触，离开区域、空间缺席或闭锁结束时清理。依据[接触边界补核](../../../../research/evidence/effect-recharge-and-contact-20261206/contact-boundary/README.md)；醒来晕眩独立计时不随来源撤退清除，不追查表现动画与协程微时序。
