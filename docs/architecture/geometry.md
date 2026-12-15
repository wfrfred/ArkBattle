# 几何与坐标 API

通用二维向量位于 [common/vector.ts](../../packages/battle/src/core/common/vector.ts)，坐标转换位于 [geometry/coordinate.ts](../../packages/battle/src/core/geometry/coordinate.ts)，形状和相交算法位于 `geometry/`。几何不读取 Unit、BattleState、生命周期或业务资格。

## 通用二维向量

位置、偏移、速度与力使用 readonly 二元数值元组，以字段名表达用途。真实未知输入边界检查有限分量；内部算术信任已经建立的约束，不冻结对象或重复构造包装。

向量提供精确比较、四则运算、线性插值、点积、欧氏长度和平方距离；插值不限制进度范围，限长保持方向。通用算术不在坐标模块重复实现。

## 坐标语义与转换

TilePosition 和 WorldPosition 统一按 `[x, y]` 解释；格坐标的 x 对应列、y 对应行，格子分量为安全整数，连续坐标分量为有限数。两者复用向量表示，不在坐标轴之间交换分量。正 x 向右，正 y 向上。

Tile.center 表示格子的世界中心，保持坐标分量；World.toTile 对每个轴分别使用 ties-to-even 舍入。Direction 的 UP、RIGHT、DOWN、LEFT 向量分别为 `[0, 1]`、`[1, 0]`、`[0, -1]`、`[-1, 0]`；Tile.rotate 以 RIGHT 为基准旋转相对格子向量。方向是几何值，不意味着每个 Unit 都具有朝向：摆放方向归 Occupancy，左右面向归 Facing。

## Shape 与 Range

Shape 支持圆、轴对齐矩形和轴对齐胶囊，offset 相对调用方传入的世界原点。半径、矩形半宽高和胶囊半长均为有限非负数。胶囊的 axis 选择 X 或 Y，halfLength 是中间直线段的半长，轴向总半长为 halfLength 加半径。halfLength 为零时等同圆，半径为零时保留直线段，两者都为零时等同点。形状保持轴对齐。

Range 是 Shape 并集，空列表为空范围。fromTiles 先按指定朝向旋转相对格子，再将其转换为半宽高 0.5 的矩形；查询时另传实际世界原点。单个 Hitbox 保存一个 Shape。

`fromExtendedTiles(tiles, direction, extension)` 用于明确消费前向扩展的格状物理范围。先从原始 RIGHT 相对格分盒：以 x 升序、y 降序访问未消费格，每个种子沿 -y 取连续宽度，再沿 +x 尝试整列宽度；可扩展性始终检查原始格集合，而非未消费集合，因此方盒允许重叠。每个原始盒独立执行扩展，之后按 direction 旋转 offset 和半宽高；无朝向得到空 Range。即使扩展值为零也使用相同分盒政策，不改变独立形状的 fromTiles 语义。

`extendForward(shape, extension)` 对 RIGHT 局部 BOX 将前向长度变为 max(0, 原长度 + roundToEven(extension))，中心沿 +x 移动长度差的一半，后缘固定；对 CIRCLE 则将原半径加连续扩展量并限制在 [0.0001, 1000000]，中心不变。不为 CAPSULE 定义扩展政策。缩短成零长度的盒保留连续几何线及相切判定，但不覆盖任何整数格中心；格子显示应读取这些扩展后方盒中的整数格中心并去重，而非把每个原格独立平移。具体数值边界与分盒依据见 [形状补核](../research/evidence/p1f-range-shapes-20261210/README.md)；不复刻 Unity 的 setter 差值去重与物理接触容差。

`containsTile(origin, offsets, direction)` 将 RIGHT 相对格旋转并平移到指定格原点，返回纯格子归属谓词；不读取 Unit 或 Shape。离散格归属不替代连续几何判定，空格集合始终不匹配。fromTiles 与 containsTile 接受无朝向（null），分别得到空 Range 与恒假谓词。

## 几何计算

contains 检查点，overlaps 检查形状。任意成员命中即满足 Range，边界上的点和形状间相切均成立。三种 Shape 可以任意组合进行相交和扫掠计算。

sweep 返回形状沿直线平移的首次接触比例，范围为 0–1；初始重叠或相切为 0，无接触为 null。起终点相同退化为静态相交。计算期间双方尺寸、偏移和目标位置不变，不计算旋转或目标轨迹。

强制移动复用 Shape，使用 `sweepAgainstBox` 查询与地块碰撞盒的首次接触比例和向外法线。运动据此裁剪法向速度，贴着碰撞盒平行移动时保持切向。

### 静态凸区域

[convex.ts](../../packages/battle/src/core/geometry/convex.ts) 提供世界坐标下的 `convexHull`、`bevelExpand` 与 `overlapsConvex`。凸边界由有序顶点表达，空列表为空集，一个顶点为点，两个顶点为线段，三个及以上为凸多边形；边界不重复首尾顶点，不含重复点或共线中间点。`convexHull(points)` 不修改输入，去除内部点、重复点与共线中间点，返回逆时针的规范边界。

`bevelExpand(boundary, distance)` 接受任一绕序，distance 为有限非负数。空集、点和零扩张保持原边界。正距离外偏要求每条边长度有限且大于零，否则抛出 `RangeError`。原始点列可能重复时可先用 `convexHull` 规范化。两个不同端点通过法线外偏形成全宽 `2 × distance` 的平端矩形，纵向不延长。多边形按每条边向外偏移两个端点并连接相邻偏移边，形成切角边界，不延长偏移边求交，也不生成圆角。

`overlapsConvex(boundary, shape, position)` 对凸区域与实际 Shape 执行静态闭集相交，计入 `position + shape.offset`。圆、盒、胶囊分别使用点、矩形、线段构成凸核心及对应扩张半径，零尺寸自然退化；两个凸核心的最短距离不超过半径即相交，包含、边交叉和相切均成立。空区域不匹配。该接口不为 Shape 或 Range 增加变体，不参与 Sweep、动态碰撞或地形裁剪。点选、外偏量、端点锚和脉冲归具体 Content；依据见 [Case 107](../research/cases/107-alchemist-moving-fields-and-polygon.md)、[Case 109](../research/cases/109-stronghold-enemy-mechanism-contracts.md)。

几何公式及边界由[几何与空间验收](verification.md)集中保障；战场筛选与命中业务另见[Spatial](spatial.md)和[Projectile](projectile.md)。
