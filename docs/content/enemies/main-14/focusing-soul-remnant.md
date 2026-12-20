# 聚焦魂灵残迹 / 棱镜魂灵残迹

[参数](../../../../packages/battle/src/content/enemies/main-14/focusing-soul-remnant/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-14/focusing-soul-remnant/unit.ts)支持卫戍协议 V3_1_1 非教学 [`enemy_1429_lrwzrd`](../../../research/evidence/enemy-e4-c-20261211/tables.json#L3486) 和 [`enemy_1429_lrwzrd_2`](../../../research/evidence/enemy-e4-c-20261211/tables.json#L3711) 等级 0。两型均见[魂灵法骸随队配置](../../../research/evidence/enemy-e4-c-20261211/tables.json#L4572)，未验证动态投放。

## 普攻与拾魂

[普攻](../../../../packages/battle/src/content/enemies/main-14/focusing-soul-remnant/action.ts)按[同一主动与接战能力](../../../research/evidence/enemy-e4-c-20261211/config.json#L10606)处理。基础间隔 4 秒，受阻时优先阻挡者，平时在半径 1.7 内按仇恨选一名地面普通目标。客户端 26-11-27 的 Attack 原长 33 帧，第 19 帧发射[法术追踪弹](../../../research/evidence/enemy-e4-c-20261211/config.json#L5749)，速度和缩放上限均为 1。[弹速](../../../research/evidence/enemy-e4-c-20261211/config.json#L17712)每秒 18 格，寿命 10 秒。

[接触光环](../../../research/evidence/enemy-e4-c-20261211/config.json#L6617)与[魂灵法骸](infused-soul-husk.md)共用[拾魂](../../../../packages/battle/src/content/enemies/mechanics/soul.ts)。本体在场时，半径 0.25 内新接触的同阵营地面[魂灵涡流](soul-vortex.md)须有生效标记。[未满三层](../../../research/evidence/enemy-e4-c-20261211/config.json#L23143)才占用标记、增一层并以自身为击杀者直接处决，不结算伤害。满层时保留涡流，持续接触不重复触发。沉默不关闭光环。

## 巫术激流

持魂且同行或同列有可选地空目标时，[Laser](../../../../packages/battle/src/content/enemies/main-14/focusing-soul-remnant/laser.ts) 优先于普攻。按根格判行列，受阻时锁阻挡者，其余按仇恨选一名。初冷 0，结束后[独立冷却 15 秒](../../../research/cases/39-death-attribution-and-attribute-ranges.md#L226)，受迟钝影响。沉默阻止启动。Skill_Begin、Skill_Loop、Skill_End 由[固定时序](../../../research/evidence/enemy-e4-c-20261211/config.json#L11255)驱动，起手 6 帧，持续到第 240 帧。

起手以[当时魂层数乘 atk_ladder](../../../research/evidence/enemy-e4-c-20261211/config.json#L23046)决定增攻上限。每满 30 帧累加 atk_step，达到上限即止，结束或中断撤销。释放时[清空全部魂](../../../research/evidence/enemy-e4-c-20261211/config.json#L23010)，后续拾取留给下次。数据库的倍率、每秒增攻、每魂上限分别为 0.4 / 0.4 / 0.25 和 0.5 / 2 / 0.4。传入查表关卡的[基础型覆写](../../../research/evidence/enemy-e4-c-20261211/tables.json#L14633)或[棱镜型覆写](../../../research/evidence/enemy-e4-c-20261211/tables.json#L14853)时分别采用 0.2 / 0.2 / 0.25 和 0.2 / 0.4 / 0.4。

[光束](../../../../packages/battle/src/content/enemies/main-14/focusing-soul-remnant/projectile.ts)按[目标位移绝对值较大的轴](../../../research/evidence/enemy-e4-c-20261211/native-methods.json#L585)向一侧地图边缘格中心发射，平局横向。发射时固定线段，[宽 0.65](../../../research/evidence/enemy-e4-c-20261211/config.json#L21356)，逐帧检查地空普通目标，忽略迷彩。首次接触即按当前攻击力乘倍率造成法术伤害，[同一目标间隔 1 秒](../../../research/evidence/enemy-e4-c-20261211/config.json#L21048)。施法结束即收束，实际最多持续 7.8 秒。见[拾魂竞争与单向增攻回归](../../../../packages/battle/test/content/enemies/main-14/focusing-soul-remnant.test.js)。同格方向及行列边缘的命中体差异未实机核对。
