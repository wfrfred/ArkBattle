# E6-C · 非主题敌池第45–66家族（2026-12-11）

范围 act3autochess/V3_1_1，28题定 ID（22家族，1111_2 至 2135）；另选 1161、1204两型、1210低型、1269、1434 的实际或条件派生，不计题定。固定镜像 revision 9a71210244df6a1db918b9637a43418c4727a5fd。仅配置与定向静态普通路径，未实机、未核 XLua。

- [tables.json](tables.json)：图鉴、EnemyDB 各 level、activity 生成/随队/特殊奖励、96非教学文件的实例及引用。实际静态 ID 1111_2（6次，HP24000）、1209_2（3）、1424（3，局部爆炸倍率2.5）、1427（23，另32关Ref-only）、1430（4，HP60000）、1435（5）、1438（6）；1210_2仅 h07_03/_s Ref，实际死亡派生。四个普通稀有型由 enemyeffect_5–8 追加，四个 _2 共享 Prefab、只由 aceffect_band_16 四选列表替换。另术师快艇等来自具体奖励词条。不宣称动态实际等级。
- [config.json](config.json)：active manifest 26-11-27-15-08-30-14016618，敌 bundle 6/8/9/11/12/13/16/17/19/20 base，33、projectile c4ef20、Holder cb7c54 hot；398选中行为/空间组件、13弹道、44 Holder（0解码失败）。保留实际 PathID/指纹、配置源、trigger/selector 与 buff 子程序，byte enum 不转bool。原表活性源石 tile_infection 与污染 mark 不混同；无 rope、tile_stairs、neutral mark、trap_156_dsshell 的静态同模式引用，相关实际能力为条件证据。

## 决定战术差异的锚点

- 茶器 1204/_2（由1203/_2实际 DeadSpawn Holder847各四个）是真实 PropLikeEnemy -3497358646261509769/-8550218135237237472，空 combat、4/6 次数HP，_acceptSpecificDamageType=true、_acceptDamageType=2。当前 #79539 0x180b29651–9d 对 type3 直接放行，其他查配type2，错误返回false（0x180b298ba）；0x180b296bd–74b 合法负 delta 实扣1，Modifier.realDelta=-1。即法术或真实，不是任意伤害；1210双型空combat且不限伤害类型、35/45次数HP。沿 [Case11](../../cases/11-damage-apply-and-hp-application.md) / [Case109](../../cases/109-stronghold-enemy-mechanism-contracts.md)，不是类型次数盾、无 raw BLOCK_FREE。
- 圣杯 1430 Aura6923895032682478307、验证器 -7270726871997515037 排已有 enemy_lrrook[dmgCore] 与圣杯标记，Holder3569 priority=-3000 的 event10 排 INSTANT_KILL_LIKE_DAMAGE、WALK 与 ANY_ATTACK（#102691 0x181213762–777 flag查询后按配置isUnset反相）。真正 DamageScale _isOneMinus=false，在 #100394 0x181173a05–a3a 按当前 Modifier.value 乘倍率并 set；0x181173bd7–c05 用实际 setter 后值-旧值，加既有 delta_damage 缓存。取 abs 后嵌套 FixedValueDamage PURE、有源、不skip、不触发来源Formula；#100315 0x1811600a8 选有源不触发普通来源公式的 helper，0x18116029a ApplyModifier；再重置delta。DB damage_scale=.05 留原受击宿主5%，非分摊5%，也非按实损。若工作值拒绝修改，不凭倍率虚构差额。现同步接收/公式 options 和独立内容 Hook 足够；跨内容的标志排除可通过单次 ApplyOptions.exclude，不加无界通用旗位。
- 圆仔两型共享实际 Shield/Shield_Back，Holder3271 朝向与移动方向控制、3273 event10 仅对 FRONT 的 PHYSICAL_AND_MAGICAL 减80%。#102734 0x181213b52/0x181213bd4 读双方 gridPosition；bde–be7 同列取设定 NONE；be9–c15 比列与自身朝向，不是任意向扇区或真实弹道来源。普通格朝向可表达。
- 聆风猎手 2135 Holder8687 先检查未阻挡和无冷却标记，MODIFIER_SOURCE 做 nearest reachable tile；#103402 0x1812569fe 查route可达，a33距离，a6f/ab排 tile_end，b33格合法，b72同格。Holder8686以相同选择后 BlinkNode 的 _useRowAndColOnBlackboard=true；#103896 0x18126c6bd–7de 取格坐标，0x18126c7ec–805→0x18126c688调用 #78709 grid overload；其0x180ae4e11 CheckPassable，0x180ae4e4e 明示 ReleaseBlock。沿已定 [Case31](../../cases/31-route-operations-and-state.md) 与 [Case110](../../cases/110-bounty-boss-protection-phase-and-movement.md) 显式解绑，非 #12 或 #9 TELEPORTED。
- 1415_2 的 Holder1665 安装 BLOCK_FREE/DISARMED/UNMOVABLE 并切 Stun mode，条件需 rope、本模式未见静态生产者；不冒作标准STUN。1438 的 4518/4509/4507/4524 吃合法 trap_156_dsshell_passive、瞬杀并增攻HP，1434候选死亡Holder4523的甲壳地块产生及1187→6172 BLOCK_FREE为条件链；Case113 的共享lookup关闭概率分支，不称实际场内必达。
- 1321 Holder2897 实际三次独立召唤1269（.7s、三横偏移、源死不停止）；1269 BuffToOwner -998236046642684198→2841：首次攻击后检查 LEVITATE/FROZEN/STUNNED/SLEEPING 未存在才切DieMode并瞬杀自身；不能让已发弹依赖源持续存活。1162 Holder581 排 FALLDOWN派生1161；1203/1209 Holder847排坠落分别各4茶器/各1灯盘。其余实际选中组件均直接支持独立普通技能、属性、地块、索敌、Elemental 与生命周期组合。

复查（仓库根目录）：

    batch=docs/research/evidence/enemy-e6-c-20261211
    python "$batch/extract.py" --out /tmp/e6c-config-replay
    export PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId"
    mkdir -p /tmp/e6c-native-replay
    python "$batch/extract-native.py" /tmp/e6c-native-replay
    python "$batch/extract-prop.py" /tmp/e6c-native-replay
    python .agents/skills/arkbattle-native-research/scripts/archive.py --batch "$batch"

选中原生方法及 tail/funclet 分支以该客户端指纹复查，相关类型从 native-types.json；仅说明这些路径中确认的结果。无新独立 Core 编号；条件标准身份归现 #9，而非改造现有生命周期或伤害域。未修改实现/测试、未跑构建、未提交。
