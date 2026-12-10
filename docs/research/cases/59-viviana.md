# 薇薇安娜的攻速偷取、灼燃附伤与近战盾

## 同属性偷取的两端

S2 以一次攻击机会的 80/20 权重选择普通攻击或强化二连击。仅强化 Ability 的施放期安装 `vvana_s_2[steal]`。该模板在来源的 BeforeTargetApplyModifier（事件61）检查伤害与存活目标，触发 `vvana_steal_attack_speed`；已取消的伤害在此前截断。每个被命中的目标分别建立减益；自身已经达到收益上限，继续命中其他目标仍能降低后者攻速。[组件与 Holder](../evidence/arts-fighter-20261211/README.md)。

实际 `StealAttributeAbility` 用黑板读一次量与上限，二者专三均为40。已记目标按 `min(原累计+一次量, 上限)` 更新，达到上限不重复扣。当前配置未启用“目标攻速至少保留1”，不按目标属性还剩多少削减本次的名义采样。自身最终加值为 `min(记录总量, 上限)`。比如同时命中两个不同活目标，各自 -40，自身 +40。目标项精确随本次能力/来源清理，目标单独失效不要求立即结束自身的增益；重新部署或再次开技能均使用新一轮记录。[当前字段及指令](../evidence/arts-fighter-20261211/steal-native.json)；[PRTS](https://prts.wiki/w/薇薇安娜#技能)。

DB 的 `steal_attr_target[attack_speed]` 是目标宿主上的 DEFAULT、跨来源、按攻速数值的强度匹配，FINAL_ADDITION。其他来源对同一目标的同类偷取应取强，各来源的候选可独立结束；`steal_attr_self[attack_speed]` 关闭覆盖。其他已证目标组为 atk、def、max_hp，分别独立，具体取样、上限和资源后继仍归实际能力。普通的攻速降低、其他属性竞争以及偷取者自身加值各有身份。[既有 BuffDB 快扫](../evidence/core-standard-groups-20261209/scan.json)；[Case01](01-buff-installation-and-parent-scope.md)。

## Δ 的两笔与回复、护盾

AFT-Δ1 模板挂**来源伤害输出事件11**。在此时检查目标正处于 FIRE 爆发恢复期，且当前 Modifier 没有本模组的递归保护键。立即嵌套向同一目标提交 `ELEMENT / ADDITION / NONE` 的 HP 伤害，取**实时来源 ATK × 0.15**。不复用主笔技能倍率，不要求主笔先实扣 HP，也不限主笔为法术；嵌套笔带专属键，禁止自递归。普通有效来源路径保留实时公式；无强制取消豁免，正常同步嵌套继承触发时实际 Ability/Projectile 命中样本，独立外围本就没有样本时传空。HP 类型 ELEMENT 自身不另行抽法术命中。[模组模板](../evidence/arts-fighter-20261211/holder.json)；[攻击与独立输出](27-attack-additions-and-damage-events.md)；[PRTS](https://prts.wiki/w/薇薇安娜#模组)。

Δ2/3 是天赋的另一段，分别在自身/强化模板的**来源应用后事件21**筛自身来源、MAGICAL 的已结算伤害，按该笔 Modifier.value × 5%/9% 施加 FIRE EP；处于精英/领袖范围时比例翻倍。这里的基数是伤害工作值，不能用当前 ATK、敌人实际少掉的 HP 或嵌套元素 HP 伤害反算。若本笔主法伤的这次 EP 才令目标爆发，先前已通过的事件11不会倒回补发15%元素 HP；同一轮后续一段则可吃到。精英增幅是 `vvana_t_1` 私有 DEFAULT 覆盖，整体替换基础 T1；其来源法术增伤及接收物法减伤不可分别套进其他来源的标准法术增伤或标准庇护覆盖组。[元素与主击顺序](27-attack-additions-and-damage-events.md)；[配置批次](../evidence/arts-fighter-20261211/README.md)。

T2 挂事件11，按每次向精英/领袖输出伤害检查概率，效果发生在目标接收前；因此多段、多目标、符合条件的嵌套伤害分别获得机会，主击后续被挡不反推此前未掷骰。普通版本使用私有 UNIQUE 护盾，带黑板上限的 Y2/3 使用私有 STACK；上限分别为1/2，达到上限不再增加库存。接收事件10先检查实际来源 ENEMY，再用 MELEE 攻击途径抵挡，不限敌人的职业或部署位、也不检查物理/法术类型。每次成功抵挡后消一层；沿项目正额及禁止 BLOCKED 不耗盾政策。它不参加跨来源的通用单次抵挡组。[护盾模板](../evidence/arts-fighter-20261211/holder.json)；[护盾、取消与输出事件](38-damage-classification-and-permissions.md)。
