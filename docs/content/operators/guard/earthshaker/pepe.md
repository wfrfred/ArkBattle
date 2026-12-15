# 佩佩（Pepe）

## 支持范围

[实现](../../../../../packages/battle/src/content/operators/guard/earthshaker/pepe/)支持 `char_4058_pepe` 普通战斗的合法养成、潜能、三技能各档、无模组、HMR-X（`uniequip_002_pepe`）和 RA-α（`uniequip_003_pepe`）各三级。使用标准部署卡，无编队效果和专属召唤物。见[分支契约](README.md)与 [L4 验收](../../../../../packages/battle/test/content/operators/guard/earthshaker/pepe.test.js)。

## 关键机制与依据

- **往昔传承**按 `pepe_t_1[skill_on]`、`pepe_t_1[kill_sp]` 绑定当次激活。仅本体归属的敌方死亡按 `sp` 累计，限 `max_sp`，结束时一次强制回复，仍受容量上限约束。强力击也结算。X 二、三级采用所选潜能对应的天赋覆盖。
- **弥漫莲香**以入场光环作用于所有近卫干员，含自身。原表天赋键 2，实际 TargetValidator 的 professionMask 为 1。离场撤回本来源贡献。
- **盖戳！**与普攻共用攻击时钟，均为 25/54 帧，强化攻击按技能档位计倍率与充能。受控时先查技力、攻击机会、有效目标、其他技能和行动限制，眩晕、冻结、浮空或无法行动中有不可抵抗实例则拒绝。允许强启时瞬间净化全部可抵抗状态，再由替代攻击核验并支付，成功启动也执行净化。仅已登记强化轮在释放前因原目标死亡取消时返还本次费用。见 [Case 66](../../../../research/cases/66-earthshaker-splash-and-highland.md) 与[替代攻击契约](../../../../architecture/action.md)。
- **阻遏混乱锤**经 10 帧未付费开场，切换到 2-5 范围及 5/36 帧动作。在范围与阻挡候选的去重并集中随机选一人。成功开启次数保存在本次部署的技能上，后续开启额外加速，最多两层。
- **时光震荡**经 10 帧未付费开场，增加基础间隔。释放时以旧层数扩圆，补入其余合格阻挡者，按去重后的整锤人数判定 HMR-X。逐人先施加眩晕再构造伤害请求，主目标眩晕独立于命中，副目标使用[可失手的标准眩晕](../../../../research/cases/69-instructor-pallas.md)，随轮级失手跳过。整锤输出结束后，原执行仍有效时按主目标触发一次 `add_atk_range`，攻击与半径共用同一可清洗叠层，最多四层，激活结束清除。满层前后 Loop A/B 时序均为 35/66 帧。
- 攻击帧为 OnAttack / 动画全长，30 fps。上述攻击组件 `_timeMode=0`、`_maxAnimScale=-1`，按[普通动画缩放](../../../../research/cases/07-action-timing-and-animation.md)采样。技能、模式和附件绑定见[实际配置](../../../../research/evidence/earthshaker-20261211/README.md)。

## 取舍与未核实项

RA-α 保留三档常规 HP、ATK、DEF 面板和原有普通天赋。模组表的 `validInGameTag=sandbox` 部件仅在生息演算使用，本次不接携资源缩短再部署、宝箱视野、近卫及相连资源余震。普通战斗不会触发 HMR-X。异常强启使用现有控制身份，不新增无法行动的施加来源。时序遵循项目 Tick 量化，未核验线上热更。
