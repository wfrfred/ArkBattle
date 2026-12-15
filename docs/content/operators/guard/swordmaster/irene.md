# 艾丽妮（Irene）

## 支持范围

- `char_4009_irene` 的全部合法养成与潜能，S1–S3 各 1–10 级。支持 SWO-Y（`uniequip_002_irene`）、SWO-X（`uniequip_003_irene`）、ISW-α（`uniequip_004_irene`）各 1–3 阶及无模组。ISW-α 在普通战斗只应用面板。
- [剑豪共性](README.md) · [个人验收](../../../../../packages/battle/test/content/operators/guard/swordmaster/irene.test.js) · [配置与入口](../../../../../packages/battle/src/content/operators/guard/swordmaster/irene/unit.ts)

## 关键机制与依据

- 审判之火在每笔物理公式开始时检查浮空旗标和当前飞行层，任一满足必获比例穿透，否则独立掷骰。地缚赢得运动层仍可保留浮空旗标。净化之剑常驻攻速，Y 二、三级追加攻击。全场有存活在场的普通敌方海怪时再加一份，地空均可，忽略普通受选限制，多名不叠加。[天赋模板](../../../../research/evidence/b3-swordmaster-20261211/holder.json) · [全场选择器](../../../../research/evidence/b3-swordmaster-20261211/prefabs.json)
- 起风（S1）攻回自动替代，沿用启动目标。39 帧动作的首笔在正面 11 帧、背面 12 帧，先申请普通浮空再攻击。第 20 帧只追击原目标。首段释放前丢失目标按替代攻击退款，第一笔击倒后不退款。[动画](../../../../research/evidence/b3-swordmaster-20261211/irene-animation.json) · [技能绑定](../../../../research/evidence/b3-swordmaster-20261211/prefabs.json)
- 裂潮（S2）攻回手动两充能，须有地面目标，按阻挡优先及仇恨锁定前方名单。30 帧动作第 8 帧释放，只有有效重量不超过黑板门槛才申请浮空，超重仍受伤。S1、S3 无此门槛，重量超过 3 按普通浮空减半。[Case 73](../../../../research/cases/73-sword-levitation-and-tremble.md)
- 判决（S3）攻回手动，仅空中目标也能开。8 帧起手第 4 帧对锁定的地面全体先浮空再攻击。进入射击立即发射，按黑板间隔逐发随机重选当前地空中心。连续射击共享独立于首段的命中样本。瞬达弹以落点为圆心，半径 1.1，忽略迷彩，可溅及施法范围外的地空敌人。[射击与选择](../../../../research/cases/73-sword-levitation-and-tremble.md) · [命中圆](../../../../research/evidence/b3-swordmaster-20261211/splash.json)
- X 二、三级在本人本次技能内击倒有浮空旗标或处于飞行层的目标时记一次，包含 S1。结束后 3 Tick 按普通 SP 资格结算，击倒多名不重复。X 三级还提高审判之火的穿透比例。[击杀与回技模板](../../../../research/evidence/b3-swordmaster-20261211/holder.json)

## 取舍与未核实项

- 按[项目时序政策](../../../../architecture/semantics.md)处理离散帧。S1、S2 用攻速周期缩放，S2 保留普攻冷却。S3 以 8 帧起手和 115 帧射击动作计算占用，发数及间隔由技能黑板决定，结束清普攻冷却。未复刻客户端协程的帧内先后。
- [模式资格](../../../../research/cases/73-sword-levitation-and-tremble.md#艾丽妮的模式限定模组)仅限集成战略。普通战斗不启用再部署缩短、入场技力、区域弹体、空中易伤、友军部署浮空或原格再部署开技。未接入集成战略场景系统。
