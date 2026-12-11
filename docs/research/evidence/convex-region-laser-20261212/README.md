# 静态凸区域与连线：#24 边界补核

2026-12-12。针对 [Case107](../../cases/107-alchemist-moving-fields-and-polygon.md) 与 [Case109](../../cases/109-stronghold-enemy-mechanism-contracts.md) 的几何语义，在已保存实际绑定基础上仅补决定区域形状及命中资格的客户端普通分支。DLL SHA256 `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`，metadata v29 SHA256 `b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`，同前两批。本批未实机执行，未确认 XLua 覆盖或 Unity 物理容差。

## 引星棘刺 S3

实际 [Prefab](../b7-alchemist-20261211/prefabs.json) 的 Thorn2PolygonRange 两个字段 `_polygonLineColliderWide`、`_polygonColliderOffset` 都是 float32 约 .325；[既有 hull 证据](../b7-alchemist-20261211/polygon.json) 及 [tail](../b7-alchemist-20261211/polygon-tails.json) 保留 #76370/#76373。 [字段](fields.json) 对应 +0x58/+0x5c、m_result(+0x98)、m_resultOrigin(+0x80)。[本次补核](polygon.json)：

- #76369 `InitPolygonCollidersIfNot` 0x180a3ee1d、ee49 以 Tile 的 gridPosition.asLocalPosition 建点（格中心），0x180a3ef0e/ef20/ef2a 依次计算 hull、处理区域边点、求外接轴向盒。不是将每个点对应地块面积并成多边形，也没有沿边检查地形通行性。
- #76371 `_OptimizeLineCollider` 0x180a400f1/4011d/40149 当结果恰有三点，比较两边长度之和等于第三边，删中点。0x180a401b6–1ba 对不足两点直接返回。一般外偏循环 0x180a40230–40532 计算边的归一化外法线，0x180a40372、4045b 取 +0x5c 外偏量，对每条边依次追加 `a + offset * n`、`b + offset * n`。对正常逆时针凸包，这是 **bevel 切角**，不是延长相邻偏移边求交的 miter，也不是圆形 Minkowski 外扩。
- 对两个不同端点，一般循环往返两条边生成四点矩形，宽 2 × .325，纵向止于两端点。注意 0x180a401df–40208 在将输出 List.Count 清零之后才判断 Count==2，所见普通静态路径不走该两点专用分支；即便调用 0x180a40537–4078c，该段也是端点法向乘 +0x58 × 0.5 后生成四点，没有轴向延长。不要把这一未达分支的半宽 .1625 当作当前配置最终宽度。单点 m_result 保持单点；#76373 对 <=2 的结果跳过外接盒更新，真实单点 broadphase 的有效范围仍未实机闭合。没有证据为它额外生成 .325 半径圆或方盒。
- #76368 `DoFindTargets_DISPOSE` 先经 Box2dPhysicsUtil.FindTargets_DISPOSE (0x180a3e68b) 粗选，逐候选 Unit.hitColliders (0x180a3e759) 窄选。CircleCollider2D 用实际 mapPosition 加 collider offset (0x180a3e955–99e) 和 radius (0x180a3e9a0)，0x180a3e9e7 调 PolygonCircle；BoxCollider2D 同样用实际 position、offset、size 构造矩形四点，0x180a3e923 调 PolygonRectangle。未见将目标全部压到一个圆的原生规则。
- PolygonCircle 0x180a3d763 遍历闭环边调用 CircleLine，命中任一即真，否则 0x180a3d798 PolygonPoint 以圆心做奇偶包含测试。CircleLine 0x180a3d060/082 先检查两端点，再做投影、端点 min/max 范围并距离；0x180a3d3e9 CirclePoint 以 FP 距离 <= radius，支持边界相切和单点的数学谓词。项目可使用明确的闭集精确公式，不复刻 FP/Unity 数值容差、粗选失配；尚不能把单点数学命中当作整个客户端单点范围实际命中验证。

## 铳强化与冲击之械

[实际配置](../enemy-e1-b-20261211/config.json) 的 `projectile_enemy_achunt_ray` (LaserHitBehaviour -7628473845808099539) 宽 .5、`_useStartMapPosAsSource=false`、刷新 .3s；`projectile_enemy_acfnca` (-1925861649566532333) 宽 2.9、`_useStartMapPosAsSource=true`、`_alsoUpdateStartPosition=true`、刷新 .03s。 [本次原生](laser.json)：

- #89193 `Init` 0x180e0a81c–82f 把 +0xa4 `_laserWidth` 作为 BoxCollider2D.size.x，size.y=0，然后关闭并设 trigger；宽值是全宽。
- #89194 `_UpdateBoxCollider` 0x180e0b385 可按配置更新 startMapPos，b39f 启用盒。铳普通分支 b404/b444 取弹道当前 bodyTransform.position 与 source.worldPosition，b4e8 求三维差长度；项目二维用两端单位位置。9027 的另一分支 b555/b57a 取当前 projectile.mapPosition 与 startMapPos，再求长度。b5da 设 size=(既有宽, 长度)，b626 设 offset=(0,-长度/2)（[常量](constants.json) 0x1871b7e24 为 .5）；没有长度外延或圆端帽。它是随两端变化、有平端的任意方向旋转矩形，而非两端半径延伸的 capsule 或无限射线。这个长度计算未读取地图障碍、通行性或射线遮挡。旋转挂点与真实物理接触容差、零长度物理盒行为不纳入项目精确复刻。
- 端点追随资格、实际触发间隔、入离线效果和寿命仍属具体 Content。不能由 lifeTime=60 的配置字段单独推出铳固定时长或无限时长。

## 巨型目标 hitColliders

[原生绑定](hitcolliders.json) #79982 `Unit.OnAwake` 0x180b455b9/455c3 对本 Unit 组件取返回值，0x180b455cf 写 +0x270 `m_hitColliers`（字段类型 `UnityEngine.Collider2D[]`）；#79990 0x180b4e86f 直接返回该数组。泛型组件取件体 0x18476a070 0x18476a094 调 Component.get_gameObject，在 0x18476a0c5 跳 0x1847c6a10，其 0x1847c6a94 明确调用 UnityEngine.GameObject.GetComponentsInternal（同根取件，recursive=false）。#76224 `EntityLocateRange.FetchColliders` 的普通分支亦直接调用该共享泛型体。E1-B 实际 `enemy_9021_acduml` 两型的 EnemyGiantBoss 与 EntityLocateRange、启用 trigger BoxCollider2D 在同一根 GameObject（盒 PathID 567716748612702439 / -4396521143159573156；4.95×2.95，offset=(0,1)/(1,1)，见前批 config）。因此巨型目标的盒确为实在目标命中几何，不是只凭 EntityLocateRange 名称推断。当前命中资格仍由选择器、状态和阵营决定；仅采用圆谓词不能等同于实际原生所支持的所有目标几何。

## 复查

```sh
skill=.agents/skills/arkbattle-native-research/scripts
game="$HOME/.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights"
batch=docs/research/evidence/convex-region-laser-20261212
python -B "$skill/archive.py" --batch "$batch"
export UV_CACHE_DIR="$PWD/.cache/uv"
uv run --locked "$skill/replay.py" "$batch" --game "$game" --out /tmp/convex-region-laser-replay
# raw PE .pdata 片段可用各 JSON 中的 address 与 end 重取，如：
uv run --locked "$skill/native.py" --game "$game" disasm-at 0x180a3ff93
uv run --locked "$skill/native.py" --game "$game" disasm-at 0x180e0b4e8
uv run --locked "$skill/native.py" --game "$game" disasm-at 0x18476a070
```

保存方法入口、相邻实际使用的分支及字段、常量。原始别名列表及无关字段已节选，未补造运行时分派或实机结果。
