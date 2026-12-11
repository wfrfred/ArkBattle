# E5-C · 主题敌池 C 第29–40家族（2026-12-11）

范围 `act3autochess/V3_1_1`，19题定 ID（1325 两型、1328、1329 两型、1360、1361/1362 各两型、1363_2、1387、1402_2、1425/1436/1437 各两型）；另选 1220/1221 两型、1367、1433 两型、1434 这 8 个实际或基础 DB 候选派生。固定镜像 revision `9a71210244df6a1db918b9637a43418c4727a5fd`。静态配置与普通方法路径，不是实机测试或运行时 XLua。

- [tables.json](tables.json)：原表图鉴、EnemyDB 全层、活动实际主/随队池、非教学 mode inactive、96文件（59顶层、1 shared lookup、36子关）实际 EnemyDBRef 和 SPAWN。1425 普通型 22关有静态 Ref（其中12关有真实24次 SPAWN action，均 level0/无局部 override）；其他题定 ID 无静态出兵。动态 lookup 明确 `1362/_2` ATK=900/1100、`1437/_2` 的 `0.prob1` 从 .2 降至0；非同一出生行为，运行时动态 lookup 的使用点不据静态镜像夸大。活动低阶11模式禁用 `1425_2/1329_2`，但仍有 SPECIAL pool 与随队项。保存 map tile keys；未见供暖器、巫术炸弹、唤血祭坛、掩体、污染/风暴源及地穴对应静态引用，不否定其他运行时生成。
- [config.json](config.json)：当前 manifest `26-11-27-15-08-30-14016618`；6 Enemy bundle base，projectiles c4ef20 和 Holder cb7c54 热更；323行为组件（0解码错误），3实际弹道，39 Holder 模板依赖，保留所有 PPtr、PathID、SHA256 及 byte enum。相关 alias：stun、weak[limit]、damage_resistance[inf]。1434 是 1437 原 DB 的概率分支，但本模式 lookup 将对应概率设为0，因此 1434 的死亡生成 `trap_156_dsshell` 仅作候选派生；保存模板4523与该 token 原表行，不宣称实际场内出生或独立 token Prefab 验收。

## 区分机制的选中锚点

- 弧光锋卫实际 PassiveBuffAbility 4009788810133065458→Holder1372 的 CheckEnemyUnbalanced（不是距离采样），失衡时装 cbjedi_blood／Holder282 periodic_damage_without_modify，失衡结束清除；同 [Case112](../../cases/112-enemy-pools-visibility-freeze-and-cardinal-rays.md) 冰原卫法者途径。DB damage=400、interval=.066；嵌套配置 triggerInterval=-1，二者黑板覆盖桥尚未对普通周期实现独立复证，不将图鉴的距离描述改成 rupture。两镜卫 Holder1383 event10 每次未取消接收增层，再按累计次数调DEF/RES；DB max80/85、合计 DEF -4000/-4250、RES -160/-170，三外观阈值 15/45 或 15/60。当前固定80上限字段与DB覆盖需要参数桥，不由名称推额外全局属性修改。
- 新生血裔：Holder2983 event14 按当前目标实际阻挡数乘 .2 加1，AtkScaleUp；并非静态容量决定。实际 PassiveBuffAbility 6086414477959895110→Holder1066 的 event21 `ON_AFTER_OUTPUT_DAMAGE`，HealViaDamage(DAMAGE_SCALE, filterModifierCancelled=false)，DB heal_scale=2.2。当前 #101043 0x1811a0dbf..df1 仅字段为真才查取消；e0d 检查伤害，e46..e4b type1，e91 取黑板，eb5 读 Modifier.value、ec3 乘；f51 检查正值，fac→fe7→1055 按现有计算、NewHeal、ApplyModifier。不是按 HP 实损或防抗前威力。事件时序仍遵 [Case27](../../cases/27-attack-additions-and-damage-events.md) 普通后置与项目成功应用政策，未核所有旁路取消分支。
- 1360、1363 的 Holder2984，1361/1362 的 Holder2970，为 owner killed 的 `FilterDeathReason(FALLDOWN)→IfNot→SummonEnemiesFollowMyRoute`。#103057 0x18122bef0..bef8 比较真实 finishReason 相等；即排除坠落，不是只在坠落时出生。[Case39](../../cases/39-death-attribution-and-attribute-ranges.md) 明确 FALLDOWN 不等于一般 HP_ZERO。4个大君造物实际同模板1059：阻挡开关给 blocker 按源+1容量（maxValid6），关系消失减1；并有 Holder119 物法减伤 .9。1367 血珀实际无 combat、被动 raw22/8（UNMOVABLE_PRIVATE/UNBALANCE_IMMUNE），HP比每秒.1（Holder2986），祭坛标记护持及结束由 Holder2985。场内无地穴静态引用，既有 Content 负责坠落前的派生抑制。
- 1361 实际 `projectile_enemy_dthrow` 的 SimpleProjectile -3112252485564201526 未随源失效停止，HitBehaviour3228713104402056650 仅停止时查 hit，DB delay4、半径1.1；反巫术车的优先选择只在对应标记存在启用。1362 主技能 StunAttack cost3、攻击回复SP、真实 stun alias4s。1363 event10 由标准目标资格筛伤害来源施5s ASPD-40，UNIQUE；条件 Aura -7192849893706478146/filter -5636144058882765378 对真实炸弹标记给 raw13，并且离开清除。
- 1387 Default 与 Burn 两模式真 Holder3421/3420 周期加/减独立防抗属性层（非额度盾），属性 DEF multiplier .1、RES+5，DB cap10、interval3。进入/离开供暖器的触发标记 Holder3417/3418 改 mode；场内未见供暖装置，但 Default 增层有直接安装。1402_2 Holder2556 event10 敌侧合格来源且非沉默，挂暴露记号+weak[limit] 5s、1.2。脆弱 DB alias（DEFAULT weak[bonus]）与已有 fragile 对应；无掩体时仍有脆弱，不能把暴露直接等同于普通隐匿免疫。
- 1425 两型 Holder3581 每 .5s 查三污染标记之一，强制触发 triggerAnim；BuffDuringCastingFixed 5206490681133026625/-9152759988412417831 raw[11,18]，结束 Holder3579 切 Originium mode，伤害类型变更、Aura damage/SP slow。条件生产者归 #9 FORCE_DISARMED；本模式未见静态初始污染源，不能宣称每局进入此阶段。
- 1436 两型 event7 实际低血过滤、非沉默且无 split_mark，触发技能0；BuffDuringCastingFixed -6766679998747554978/8830843426136833775 raw22 UNMOVABLE_PRIVATE；技能 active Buff Holder4521 event0 生成同型1个、立即给无源 split_mark 再装带来源 copy_hp 4520（CopyHealth _copyByRatio=true, skip=false），结束原 listener。CopyHealth 的缺血比例伤害机制已由 [Case29](../../cases/29-hp-and-ep-healing-settlement.md) 实证，不是将当前HP裸赋值；原始半血阈值.5与偏移由DB配置。派生路线/等待按 Case109。1437 两型 Holder4519 event0 在自身开始预选嵌套随机分支，4510/4511/4512 event3 分支实际死亡出生加速；不是在死亡时才抽。#101613 0x1811c20e5 取概率、2117 调随机判定、2130 两个 action list（2132 或2156），不是一次把 p1/p2 解释成累计阈值。普通路径精确随机零边界/运行时消费未另核。

## 复查

从仓库根目录：
```sh
batch=docs/research/evidence/enemy-e5-c-20261211
python "$batch/extract.py" --out /tmp/e5c-config-replay
export PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId"
python "$batch/extract-native.py" /tmp/e5c-native-replay
python .agents/skills/arkbattle-native-research/scripts/archive.py --batch "$batch"
```

原生方法/类型/分支按现版重新定位后核实；存必要指令、输入指纹、类型/字段、区间哈希。Native RandomAction 的 .pdata 仅 entry，普通路径按 tail 及成功分支分别登记。未展开未能改变本批 Core 判断的随机实现细节、动画相位或未核 XLua。未改实现/测试，未运行构建测试。
