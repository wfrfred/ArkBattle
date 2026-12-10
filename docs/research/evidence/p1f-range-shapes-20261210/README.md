# 前向扩展：自动方盒生成、FP 舍入及圆半径下限

2026-12-10，补 [Case39](../../cases/39-death-attribution-and-attribute-ranges.md) P1-F2 未闭合的三个问题。与 [前次范围消费者批次](../p1f-time-range-20261210/README.md) 使用同一客户端 GameAssembly SHA256 `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`、metadata v29 SHA256 `b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`。普通静态分支，未执行战斗、未核 XLua 或特化范围。

## 自动方盒

- [native.json](native.json) #32640 `RangeData.OnInit` 在 0x182473ca2 调用 `ConstructBoundingBoxes(grids, direction)`，写入实例 +0x28；字段见 [fields-and-constants.json](fields-and-constants.json)。
- #76074 `AutoLoadBoxRange.FetchCollidersByRangeId` 在成功查找 rangeId 路径，0x180a12160 开始遍历 rangeData+0x28；0x180a121ff、0x180a12219 分别读矩形 center、size 并写入 BoxCollider2D 的 offset、size。不存在为每一个格独立建立方盒的通则。
- #32641 `RangeData.ConstructBoundingBoxes` 0x1824737f9 调 `GridPosition.RotateVector`，目标方向参数为 0（原生 UP）。构造旋转后的格列表并在 0x1824738f5 / 0x182473910 分别填 `s_sharedRemainingSet` 和 `s_sharedAllSet`。0x182473a2d 用 #32648 比较器排序，比较器 0x18247c750–0x18247c762 按 row 再 col 升序。0x182473ae5 检查 Remaining，0x182473b19 据此调用 #32643，并追加成功矩形。
- #32643 `_TryFindBoundingBox(min, remainingSet, allSet, out rect)`：0x182473d57 检查起点是否尚剩余，0x182473d72 消费起点。0x182473db0–0x182473dec 沿 `GRID_RIGHT` 持续到 All 第一个缺口；0x182473e21–0x182473e5a 检查下一行整个既定 col 区间是否在 All，成功则 0x182473e70–0x182473ea1 从 Remaining 移除该行，0x182473ed3 沿 `GRID_UP` 前进，再尝试下一行。注意使用 All 而非 Remaining 判定是否可扩展，因此可能覆盖此前已被消费的格；重叠矩形不能随意重新分割。0x182473f0f–0x182473fc4 以最小格中心减 (0.5,0.5) 为左下，以最大格与最小格坐标差加单位向量为尺寸构造矩形。
- #28940 `GridPosition..cctor` 0x18214e828、0x18214e848 核实 GRID_RIGHT=(row:0,col:1)、GRID_UP=(row:1,col:0)。#28938 `RotateVector` 对从 RIGHT=1 到 UP=0 的差值 3，取 (row,col)→(col,-row)（0x18214e67a–0x18214e688）；#28916 `get_asLocalPosition` 返回 (col,row)。项目 `parseRange` 已仅接受 direction=1，保存 (x,y)=(col,row)，故项目 RIGHT 局部中以 x 升序、y 降序访问；从种子沿 -y 扩横向宽度，再沿 +x 尝试整条横向。最后旋转有效几何而非按世界 X 延伸。

例如项目 RIGHT 格阵 {(0,0),(1,0),(1,1)}，盒 A 覆盖 (0,0),(1,0)，盒 B 从 (1,1) 沿 -y 覆盖 (1,1),(1,0)，二者可以重叠。负一格扩展时 A 长度变 1、B 长度变 0；此例是上述算术的转译，不是已运行客户端观测。方盒扩展仍按前批 #76311 的原始盒尺寸计算，不能从上一轮有效结果重新分盒。

## FP 舍入

#76311 0x180a3baf4 调用的是 Torappu.MathUtil.RoundToInt（#228602），不是 Unity Mathf。0x186a4492f 调用 #228729 `FP.Round`，0x186a44940 转 AsInt。FP.Round 在 0x186a5af7a–0x186a5af98 清掉 32-bit fraction 并比较 0x80000000（正好 0.5）；相等时检查整数部分最低位，奇数才加 1。因此取最邻近偶数中点，±0.5→0、±1.5→±2、±2.5→±2；与早期不同版本的 [等待时钟证据](../attack-timing-inputs-20261117/README.md) 同一政策。

## 圆半径下限

#76094 0x180a145dd–0x180a145f4 对原始 radius 与连续 extension 求和，不预限幅，调用 UnityEngine.CircleCollider2D.set_radius #327727；其 0x186f36845 保存原 float、0x186f36860–0x186f36870 不修改参数而跳转内部调用。由于此处负值的战术意义不能从游戏层得到，只补两个对应的 UnityPlayer 公开符号，不追物理引擎内部。

[player-radius.json](player-radius.json) 记录 UnityPlayer.dll/PDB 指纹及 RSDS GUID+age 与实际 PDB info/DBI stream 一致性。PDB 公共符号 `CircleCollider2D_Set_Custom_PropRadius` 的 0x1801d292b 直接调用 `CircleCollider2D::SetRadius` (0x180b57fd0)，传入原 float。SetRadius 0x180b57fd0–0x180b5800e 对正常有限请求：
- `abs(oldRadius - requestedRadius) <= 1e-6` 不更新；
- 否则钳制到 `[0.0001, 1000000]`，写入半径字段。三个 float32 常量直接记录在原件。

因此负半径请求在正常正半径状态会钳到正的极小值，不是保留旧半径、取绝对值或者零。项目二维几何可采用同一数值边界，不必复制 Unity setter 的微小差值去重和物理接触容差；精确零尺寸盒或极小圆的碰撞接触边界并未实测。圆的有效半径是连续量，不转换为格阵逐格增长。

## 复查

```sh
skill=.agents/skills/arkbattle-native-research
game="$HOME/.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights"
batch=docs/research/evidence/p1f-range-shapes-20261210
export UV_CACHE_DIR="$PWD/.cache/uv"
uv run --locked "$skill/scripts/replay.py" "$batch" --game "$game" --out /tmp/p1f-range-shapes-replay
# 首段以外的关键连续区间和指令原字节、字段、常量由下列脚本检查。
uv run --locked "$batch/recheck-native.py" --game "$game"
uv run --with capstone==5.0.7 "$batch/recheck-player.py" --game "$game"
```

原件中的 `aliasListFiltered` 表示大量别名地址只保留相关名称；不以该列表断言泛型方法完整身份。项目 RIGHT 基形转译及范围逻辑不覆盖特化 Range、其他 direction 原表配置、带额外外部 Collider 的独立政策。
