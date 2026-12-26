# 截云（炮手）

## 支持范围

- `char_4078_bdhkgt` 的普通攻击、第一天赋、S1／S2 与 ART-Y（`uniequip_002_bdhkgt`）全阶段；按原表解析养成、天赋及技能解锁。
- ART-Y 固定防御穿透归炮手共享行为：[分支验收](../../../../../packages/battle/test/content/operators/sniper/artilleryman/artilleryman.test.js)。
- 验收：[截云](../../../../../packages/battle/test/content/operators/sniper/artilleryman/jieyun.test.js)。

## 关键机制与依据

- **T1** 按本账户部署历史中同一 Card Ref 的记录计次。首次成功部署的费用有 `runtime_cost` 减免；`bdhkgt_t_1` 的 `ON_BUFF_START/CheckBuildCnt LE 1` 在首次入场赋予整次在场的 ATK 加算倍率。后续部署不再享受费用减免和攻击力增益；与普通的再部署费用增长独立。
- **S1**：`skchr_bdhkgt_1` 切换攻击形态，增加 ATK 与攻速，普通炮弹选敌和溅射语义不变。
- **S2**：`skchr_bdhkgt_2` RangedOnTile 的 TileSelector 无目标要求、朝部署方向第 3 格；停止普攻、攻击范围置空，向该格发射飞轮。飞轮速度 11，以飞行前方至目标格的圆形接触区域命中地空敌人，抵达后停止平移并扩大影响半径；`projectile_chr_bdhkgt_s2_logic` 使用普通 HitBehaviour，非全场统一 SelectorHit 周期，根 `keepAlreadyHitTime=1` 约束各目标独立再次命中，忽略迷彩。每次接触伤害前附加 `bdhkgt_s_2` 的限时减速，重施采用同名 EXTEND。抵达才开始 `projectile_delay_time` 的驻留寿命；重复命中间隔、范围、减速时长按技能黑板解析。
- **S2 占用**：施法 `timeMode=3`、前摇 11 Tick、`waitForProjectileInvalid=true`，等待飞轮失效后执行 27 Tick 的后摇，结束后恢复普攻与进攻回复。飞轮不是与施法者共用生命周期的区域对象。

## 取舍与未核实项

- 默认和 S1 的 RangedAttack 等待 OnAttack，`timeMode=0`、`maxAnimScale=1`；动画原长 84 Tick，释放 15 Tick，默认映射速度 1。弹道速度 12、寿命 10 秒、溅射半径 1；抵达溅射，提前普通停止尝试主目标保底，消除不命中。命中采样实时 ATK，来源注销使用发射快照（[Case 18](../../../../research/cases/18-projectile-source-and-target-lifecycles.md)）。
- S2 使用二维圆形 swept 接触、驻点重叠和单目标冷却；飞行半径 1.1，抵达后由原表 `projectile_range` 放大，未单独复刻资源缩放过程。普通弹道变速及消除资格沿用 Case 17；飞行寿命与运动共用缩放增量，驻留及逐目标冷却按世界 Tick；驻留到期优先于本 Tick 命中（[Case 17](../../../../research/cases/17-projectile-stop-and-termination.md)）。
- [PRTS 技能备注](https://prts.wiki/w/截云) 明确地图边界会缩短目标距离；若前方第三格越界，投射至前方最远合法格；场仍是独立投射物，来源退场不直接清除。特殊关卡地块过滤及帧内附着竞态未穷尽。资料已与原表和社区说明交叉核对。
