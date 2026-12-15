# 雪猎

## 支持范围

- 已接入两个技能、天赋及 HUN-X（`uniequip_002_snhunt`）三个阶段，标准编队装配。常驻弹匣由猎手分支持久的装填 Action 保存，不属于技能 AMMO；部署时满弹，退场结束宿主库存。
- 验收：[猎手分支](../../../../../packages/battle/test/content/operators/sniper/hunter/hunter.test.js)、[雪猎测试](../../../../../packages/battle/test/content/operators/sniper/hunter/snow-hunter.test.js)。

## 关键机制与依据

- **猎手·弹匣与装填**：精0/1/2 上限4/6/8，非空有目标则射击；空弹不论有无目标，或非满无目标则装填；满弹无目标不装填。普通攻击和 S1 均在释放输出程序后扣1；无伤害装填为真实 Action，与普通射击共用行动机会及冷却余量，固定48 Tick，不受攻速或当前攻击间隔修正，未结算装填取消不加弹，且不发普通释放通知、不产生攻回 SP。HUN-X 空弹成功装填同次加2，非空加1，夹到上限。依据原表特性黑板、`snhunt_tr_init/sub/add`、HunterBulletTrigger、ReloadAnimatedAbility 及 [PRTS 雪猎](https://prts.wiki/w/雪猎)。
- **射击时序及 S1**：普通 Attack 与 ReloadAttack 均射击，后者是装填后的射击形态，不是装填。首次5F起手＋48F单次段，释放2F；连续同形态省略起手。装填后的0.2秒标志窗口支持 ReloadAttack，普通攻击或 S1 清该标志；换形态或闲置／中断重置会话。S1 以真实替代型强力击与普通攻击共用库存和时钟，非空且有目标才支付技能费用，48F单次段、7F释放。依据实际 AbilitySelectableGroup、HunterBulletTrigger 和三段配置；见[动作时序](../../../../research/cases/07-action-timing-and-animation.md)、[S1 退款补证](../../../../research/evidence/snow-hunter-attack-scale-20261209/README.md)。
- **T1·裂云一击**：实际技能 START 各触发一次，独立查询当前范围内地／空单目标，发独立0.1秒逻辑弹道，命中先安装友方寒冷再物伤，不耗常驻弹或 SP，不占普通攻击机会。伤害不乘普通弹特性倍率，禁来源公式事件；依据 `snhunt_r[trigger_attack]`、`snhunt_t[try_cold]` 与实际天赋弹道配置。
- **S2·风雪连弩**：TIME/MANUAL，充能按等级。独立技能行动，空弹且有目标也能发动；取消旧射击／装填、保留其未到期冷却，技能结束恢复普通选择。5F起手＋20F单次段，首弹1F释放，第二弹按0.18秒相对间隔随动作缩放，不绑定第二个动画事件；保留仍可接收 HP 的目标，失效重选。两颗特殊弹不消耗常驻弹，不等待弹道结束恢复行动。每颗独立命中时读取非移动判据，取相应倍率并乘一次来源特性倍率1.2，不施加第二份全局倍率。依据 MultiRangedAttack（_additionalTimes=1、_triggerDelta=0.18）、`snhunt_2[atk_up]` 和 [UpdateAtkScaleFromSourceData 补证](../../../../research/evidence/snow-hunter-attack-scale-20261209/README.md)。
- **弹道身份**：角色 Prefab 普通 Attack（PathID `-7220216058453925771`）与 ReloadAttack（`-556193901581213579`）实际 `_projectileKey` 均为 `projectile_chr_snhunt`；[技能配置](../../../../research/evidence/snow-hunter-attack-scale-20261209/configuration.json) 的 S1、S2 分别为 `projectile_chr_snhunt_01`、`projectile_chr_snhunt_02`；天赋 EmitProjectile（角色 Prefab PathID `-8963850864112082827`）发射 `projectile_chr_snhunt_animal`。
- **非移动**：原生 CheckEnemyIsStayStill 对普通 Entity 默认否，对 Enemy 排除自主运动（Move 且非 hanging）、失衡、闪现、出生与重生；TRAP 是独立 OR 条件。在当前内容集合，以 Ranked 适配 Enemy，读取 locomotion.isMoving 及 shiftable.isUnbalanced，不以坐标、速度历史或单一控制效果替代判定。依据 Enemy.IsStayStill 及 `snhunt_2[atk_up]` 的目标侧计算。

## 取舍与未核实项

- 采用当前合法装填轮完成后重新选择或接受普通中断，不建后台计时和进度续读。敌进入装填中的原生额外提前结束条件、根冷却细粒度复位、原生装填的攻回通知、Reload_Begin 5F 对本轮装填提交相位的精确影响未闭合；固定48 Tick 期末提交为项目取舍。ReloadAttack 会话按本项目三段预算、0.2秒标志窗口表达，不复制动画 FSM。
- 原生 S1 的退款要求 TARGET_DEAD 且 pre-cast（spellCnt=0），结合 allowNoTarget=1 等配置，失效后是否重选或空施放并扣弹尚未闭合。项目沿用已有 replacement 的目标失效处理；进入释放程序后结算扣弹，不添加无条件退款。
- 普通与技能攻击弹道命中采样当前攻击力，来源注销时退回发射缓存并令伤害来源为 null。按 [弹道与附加输出](../../../../research/cases/27-attack-additions-and-damage-events.md) 及现有时序量化表达；T1 保留独立固定0.1秒时长与先寒冷后伤害的顺序；项目在独立选敌出手后按物理命中率采样一次，与触发它的技能攻击轮无共享命中样本；原生该独立能力采样路径未单独闭合。S2 两颗特殊弹则共享技能攻击轮的命中样本。原生 S2 后继协程的同帧顺序与热修／额外隐式同名倍率黑板未核实，不建额外倍率 Hook。
- Ranked 仅为当前已接入普通敌的适配，不是未来全部 Ranked 的原生类恒等式；出生／重生／闪现尚无对应持续 FSM 阶段，不额外扩展 Core。
