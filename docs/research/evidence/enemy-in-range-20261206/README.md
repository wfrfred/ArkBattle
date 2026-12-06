# CheckHasEnemyInRange 的格子计数分支

2026-12-06 对 DEC-X 波登可与 LOR-Y 烈夏做定向补核。固定原表两份模板的条件节点见 `config.json`；当前安装 Windows 客户端 DLL／metadata 指纹、方法定位、字段和选定分支见 `native.json`。只解释普通 native 分支，不声称实测 XLua 热更新及同帧时序。

- 两个模板均使用 `CheckHasEnemyInRange` 且 `_checkRadius=false`、`_useAttackRange=false`。DEC-X 使用绑定的 `range_id=y-2`，不要求数量比较；LOR-Y 固定 `3-12`，数量比较为 GE、黑板键 cnt。两者其它 ID／Buff 过滤开关均未启用。
- `Execute #102901` 在 0x18121227a 取得 UnitManager，读取 +0x20 的 enemies；`Register #80078` 在 0x180b3e1a3 读取 side，值2走该集合（0x180b3e1e6），独立于 +0x30 的 typEnemies。0x181212599 加载 0x188cec138 的 TypeInfo，按 v29 编码 `(raw & 0x1ffffffe) >> 1` 解出 typeIndex 53905、`Torappu.Battle.Enemy`；接着 0x1812125a3 做类型转换。故敌方阵营和 Enemy 类别缺一不可。
- 0x1812125c8 判断对象非空，0x1812125e3 检查 `BObject.isValid #66519`（UID>0），0x1812125f8 通过虚槽40查 `Entity.alive #67884`（FSM运行且 HP>0）。0x18121263e 进入 `CheckOverlapInBox #76287`，将范围格旋转并加来源根格，而后调用 `CheckContainsPosition #76300`，检查对方根格以及适用的 Enemy.rootSubTiles。不是圆碰撞体和边界重叠查询。
- 此配置路径不检查 category、layer、hitbox、普通目标限制、隐匿、迷彩或消失标志。已有 [Case 18](../../cases/18-projectile-source-and-target-lifecycles.md) 证据表明通常消失仍保留有效存活身份；因此若未被其它内容回调终止、仍在 enemies，格子命中即可计数。这是静态组合推导，非实机逐例观察。当前引擎以 ACTIVE、Enemy 类／侧、存活、根格表达此规则，不表示多根格敌人。
- 灰喉 MAR-Y 的 Aura 配置不属于这两个已验证节点，未据此推广。

复跑：从仓库根目录用 native-research 的 `native.py --game <安装目录> --out <输出路径> disasm 102901 66519 67884 80078 76287 76300` 重新抽取；用 `type Torappu.Battle.Action.Nodes/CheckHasEnemyInRange`、`type Torappu.Battle.UnitManager`、`type Torappu.Battle.BObject`、`type Torappu.Battle.Entity` 核对布局／虚槽；`read 0x188cec138 --format '<Q'` 核对 TypeInfo 编码（按 `native.py` 的类型表解析 typeIndex）。用 `config.py <固定 buff_template_data.json> select <config.json 中路径>` 复取模板。仅相同客户端指纹复用索引和地址。
