# W

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/initial/w/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/initial/w/unit.ts)对应[敌人表](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/enemydata/enemy_database.json#L306933) `9a712102` 的 `enemy_1504_cqbw` 等级 0。[普通关卡 main_01-11](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/main/level_main_01-11.json#L2267) 第 0 波第 1 片第 1 项，路线 2，无覆写。地面步行，阻挡体积 1，命中圆半径 0.1，免疫沉默但不免疫晕眩。

## 普攻与血线

[根 6765045837394024395](../../../research/evidence/enemy-e2-a-20261211/config.json#L5780) 的 Default 和 T1 各自将 attack、combat 绑定同一普通 RangedAttack（[2133109785975003083](../../../research/evidence/enemy-e2-a-20261211/config.json#L4931)、[5588662921156499403](../../../research/evidence/enemy-e2-a-20261211/config.json#L5532)）。空闲按仇恨取范围内一个地面普通目标，接战改用阻挡者。两者都停步，面向输入，发射速度 5、寿命 10 秒的[物理追踪弹](../../../research/evidence/enemy-e2-a-20261211/config.json#L13911)，发后中断不清弹。

`enemy_1504_cqbw.skel`（TextAsset 638912613092658400，30 fps，映射速度 1）Attack 长 39 帧，第 9、23 帧各有事件，但[普攻](../../../../packages/battle/src/content/enemies/initial/w/action.ts)只在第 9 帧发一弹。依据 [Case 02 的单次事件等待](../../../research/cases/02-action-and-projectile-phases.md)和 [Case 27 的续段条件](../../../research/cases/27-attack-additions-and-damage-events.md)：一次 spell 后必须通过 CheckAnotherSpell 才能继续。[RangedAttack 继承链](../../../research/evidence/attack-addon-order-20261102/content/native/ability-type-chain.json#L575)在[方法表](../../../research/evidence/targeting-pipeline-20261109/binding/native/contracts.json#L8600)没有覆盖该槽，[基类 #64135](../../../research/evidence/facing-conditions-20261114/attack/targeting-tick.json#L45215) 无热更时返回 false。此为既有静态路径推断，未实测热更。

[血线检查 -6729622246807103541](../../../research/evidence/enemy-e2-a-20261211/config.json#L2863) 的 `useLTForMax=false`、`toggleOnce=false`。按单位 Tick 检查，生命比例不高于一半进 T1，恢复后回 Default。[被动 -3009239861492901941](../../../research/evidence/enemy-e2-a-20261211/config.json#L4058) 使用[模板 335](../../../research/evidence/enemy-e2-a-20261211/config.json#L16083) 切模式并重启，不加攻或闪避。项目按切换取消当前行动、保留普通攻击周期处理。

## C4

- [Default 技能 -2844310154929236021](../../../research/evidence/enemy-e2-a-20261211/config.json#L4183) 使用[原表](../../../research/evidence/enemy-e2-a-20261211/tables.json#L2703)初冷 9 秒，[T1 技能 -7986966951856891957](../../../research/evidence/enemy-e2-a-20261211/config.json#L2558) 覆写为 0。按 [Case 08](../../../research/cases/08-action-eligibility-and-interruption.md) 仅当前模式竞争，优先普攻，无 SP 消耗，从本次施放结束重计 20 秒，不重置普攻。两份冷却在[一个施法槽](../../../../packages/battle/src/content/enemies/initial/w/c4.ts)中切换，未启用模式暂停计时。
- 两份技能都没有独立 trigger，按普攻或接战输入启动并于开始建名单。[Default 5095531136923277259](../../../research/evidence/enemy-e2-a-20261211/config.json#L5358) 的 selector 为空，只取活输入，不另找替身。[T1 356424887913093067](../../../research/evidence/enemy-e2-a-20261211/config.json#L4702) 由[选择器 -3353799912320919605](../../../research/evidence/enemy-e2-a-20261211/config.json#L3991) 在自身半径 2.5 内按仇恨取普通地空目标，再交换前置飞行者，截取三人。漏掉活输入时先去掉末人（若有）再追加输入。见 [Case 33](../../../research/cases/33-targeting-and-targetable-pipeline.md)、[Case 70](../../../research/cases/70-soloblade-output-and-recovery.md)。
- Skill 长 144 帧，但不等第 114 帧事件。固定前摇 18 Tick 后向仍活的名单成员各发一枚[附着弹 7641693745448354158](../../../research/evidence/enemy-e2-a-20261211/config.json#L14347)。[弹体 165848699461173614](../../../research/evidence/enemy-e2-a-20261211/config.json#L13524) 寿命 3.2 秒，附着不造成伤害；普通停止或到期对原目标结算一次 180% 远程物理伤害，不做范围溅射。施法等待本轮全部弹体失效，不额外等动画。目标死亡不取消施法，不补选。发前中断无弹，发后中断逐枚停止，未消除者提前结算，见 [Case 17](../../../research/cases/17-projectile-stop-and-termination.md)。

[验收](../../../../packages/battle/test/content/enemies/initial/w.test.js)覆盖射击次数、施放与爆炸、血线、名单和中断。恰等阈值、回血重入时钟、仅空中目标能否启动、接战传参、切模式或死亡是否必走清弹及同帧次序均未获 W 专项验证。丢失目标不推断额外爆心；自动消除资格依赖运动组件，未证可消除，不主动授予。
