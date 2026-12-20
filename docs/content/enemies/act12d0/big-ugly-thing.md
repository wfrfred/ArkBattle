# “巨大的丑东西”

`enemy_1512_mcmstr`。原表 9a712102 [敌人资料与图鉴](../../../research/evidence/enemy-e2-b-20261211/configuration.json) L0、L1。[act12d0_08](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act12d0/level_act12d0_08.json) 0/4/0 走路线 14，L0 无覆写。[家族测试](../../../../packages/battle/test/content/enemies/act12d0/big-ugly-thing.test.js) 读取原关地图和十株预置巨蕈，验证近处一株被砍、击杀归机器、邻格失去防御、原格留下木桩。另见[原关出兵](../README.md#普通关卡与集成战略)。

## 机器

[原生组件](../../../research/evidence/enemy-e2-b-20261211/prefabs.json) 根 3766593958540155488，Default -1109608647376168352。30 Tick/s。

- 受阻时 Attack_1 第 17/45 Tick 只打阻挡者。3955359782610737760 基础倍率为零，[模板 165](../../../research/evidence/enemy-e2-b-20261211/holder.json) 附加物伤按黑板 3/3.5 倍，行动归近战，伤害沿模板 NORMAL/NONE 合为一笔，不另加基础伤害。
- 空闲时 Attack_2 第 21/45 Tick 发射 projectile_enemy_mcmstr，6324681893907536480 选 2.5 内地面普通目标。按 [ParacurveMovement 6084513490068582341](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L1304) 以每秒 8 格追踪，寿命 10 秒。按二维路程计算飞行时间。到达时按 3×3 格方形溅射地空目标，忽略迷彩，原目标去重。26-11-27 客户端 `projectiles.c4ef20.ab` 的 BoxCollider2D 2894634336871264197 大小 3×3，零偏移。
- CutTree 3561960064050666080 初冷及结束后冷却各 30 秒，优先于普攻。-2507682508033549728 从半径 1.8 内木墙装置随机锁一棵，Skill 第 47/70 Tick 由 4699978383537150560 对应的装置操作清树并留残骸。InstantKill 的 _noSource=false，传入机器和原树的 Ref，由装置复核归属及有效性。失效不补选。L1 的 cut_tree/max_cut 不覆盖同名绑定 cuttree/max_cnt。[巨蕈与木桩](../../../architecture/terrain.md#content-行为)随关卡预置，未接伐木员。

## 假死与大祭司

- -8666563269868053920 首次致死同体等待 10 秒，末半段恢复至满。Reborning 使用技能前延迟 2.17 秒，按释放时半径 3 内地面普通目标结算 1.5 倍物伤与 16/25 秒晕眩。按图鉴大范围晕眩处理全体，选择器 5943445378917866080 序列化上限 1 与实际多目标路径尚待实测。
- Bird 4367774188900522592 仍为地面，禁用所有行动，[无接战能力而不可阻挡](../../../research/evidence/enemy-e2-b-20261211/README.md)。-2179225383721297312 加移速、防御、法抗，每秒独立无源失血 1300，不触发受击回技，第二次致死正常离场。
