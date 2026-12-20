# 锏（敌方）

[参数](../../../../packages/battle/src/content/enemies/act14side/degenbrecher/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act14side/degenbrecher/unit.ts)对应 [9a712102 原表](../../../research/evidence/enemy-e2-b-20261211/configuration.json#L2880) `enemy_1525_blkswb` 等级 0、1。[act14side_08](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act14side/level_act14side_08.json#L1680) 第 0 波、片段 0、动作 0 取等级 0、路线 0，无覆写。[本体验收](../../../../packages/battle/test/content/enemies/act14side/degenbrecher.test.js)用真实 ID 构造出兵，范围不含卫戍、原关调度及天气。

下列 PathID 均取自 [26-11-27 组件](../../../research/evidence/enemy-e2-b-20261211/prefabs.json)，技能和天赋数值按合层黑板读取。

## 形态和血线

- 常驻抵抗 50%（791865458649264586）及表中眩晕、冻结、沉默、睡眠免疫。[RebornTalent 2873740081289687498](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L15790) 同体复生一次，等待 5 秒，末半段插值至满血。返回切第二形态，获得 10 秒无敌，按新形态重设两技能初冷。清洗例外保留 `blizzard_s[enemy]`、`blizzard_s[mark]`、`blkswb_c[log_killed]`，不另造击杀记录。
- 隐匿（−5030467128403824182、−7679827424433016374）在返回时开启，受阻即破，解阻连续 3 秒后恢复，攻击、受伤不破隐。
- [瞬息杀机](../../../research/evidence/enemy-e2-b-20261211/README.md#L15)（−4191270191004847670、−727658881831931446，[Holder 994](../../../research/evidence/enemy-e2-b-20261211/holder.json#L916)）记录返回时生命比例。每次 HP 伤害应用后，若锏仍存活，计算当前生命比例相对基线的降幅。初始阈值为 25%，降幅严格超过阈值才施放。施放前将阈值推进至下一个未到达的档位。例如单笔损失 60% 生命只施放一次，下次须超过 75%。回复不回退档位。
- 半径 2.8 内地空可选我方普通目标按 [Holder 541](../../../research/evidence/enemy-e2-b-20261211/holder.json#L835) 非强制清技并[重置自然回复计时](../../../research/cases/09-skill-mechanisms-and-requirements.md#L399)，10 秒强制缴械并阻止技力回复。无技力目标也受缴械。两个同旗标 Buff 合并表达一次控制，重复施加各自计时。按直接瞬发处理，未核实与正在施放动作的中断顺序及非伤害资源事件。

## 行动

- 受阻普攻。两形 A_Attack、B_Attack（1226172513751921098、8412181488332894666）分别 48、46 Tick，第 14 Tick 释放。[Holder 991](../../../research/evidence/enemy-e2-b-20261211/holder.json#L959)（7492492970052088266、−3518514359705538102）仅对结算当下阻挡自身者附加 20% / 40% 防御穿透。
- 肆虐风雪（−1396436364162764342、−110968478419586614）初冷和结束后冷却各 15 秒。半径 1.5 内有地空可选普通目标即有资格。A_Skill2、B_Skill2 均 62 Tick，第 19、20 Tick 首段前按选择时点 1、3 重新取范围名单，每段 1 倍近战物伤。第二形态普攻及范围攻击均 additionalTimes=1、triggerDelta=0，同一释放连打两次，沿用首段名单和轮命中样本。
- [速杀](../../../../packages/battle/src/content/enemies/act14side/degenbrecher/blink.ts)初冷 0，冷却 30 秒。受阻且可沿路线前进时，按[弑君者落点规则](../initial/crownslayer.md#闪现)闪现 1.5 格、禁挡 1 秒（−9035493912348659254、−5668164160754028086）。[ActionToOwner 5512163486475416010](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L19278)和[二形 −6342740214295432758](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L4780) 在移动前给实际阻挡者分别挂一份、两份独立标记。每份[Holder 995](../../../research/evidence/enemy-e2-b-20261211/holder.json#L860) 在 0.3 秒后到期，按当时攻击力造成 1.5 倍近战物伤。两击分别结算防御。只处理已证阻挡者，未证沿途额外目标、提前清洗或来源离场后伤害。两技能同优先级，均可用时抽选，技能优先于普攻。

速杀起手时确定落点和应跨过的路点。安装标记期间若同步触发吸引等[路线覆盖](../../../architecture/navigation.md#控制选择与计时)，闪现仍沿原计划落地，只推进原路线，覆盖路线保留自己的进度。若原路线已被移除或计划已替换，则放弃这次移动，已安装的伤害标记照常结算。

## 降雪边界

[AtkUp 5447954933825073610](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L19056)、2811511848047997386 按 [Holder 996](../../../research/evidence/enemy-e2-b-20261211/holder.json#L54) 在形态启用时及此后每 0.3 秒检查自身有效 Effect 的 id 是否为 `blizzard_s[mark]`，有标记时攻击力加 30% / 50%。[两台暴雪设备](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act14side/level_act14side_08.json#L1904)尚无地形生产者。测试手动注入标记，仅验证加攻、清洗保留和撤销，未联动设备、天气时段或地形。
