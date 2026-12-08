# 神射手 DEA-X：随距离变化的输出倍率

2026-12-08。核对安哲拉模组 `uniequip_002_cuttle` 的伤害距离边界与倍率公式；这个节点在伤害输出时求值，不根据攻击发射时的格数计算。

## 配置和原生证据

- [config.json](config.json) 保存仓库原表版本 `9a71210244df6a1db918b9637a43418c4727a5fd` 及两份源文件的指纹、JSON Pointer。模组一级特性黑板 `min_dist=1`、`max_dist=4.5`、`damage_scale=0.15`；`cuttle_e_trait` 模板 `ON_OUTPUT_DAMAGE` 调用 `DamageScaleBaseOnDistance`，来源／目标为当前 Modifier 的双方，不过滤伤害类型或施放方式，没有反向距离配置。
- [native.json](native.json) 保存当前 Windows 客户端的 DLL／metadata 指纹，以及 `Torappu.Battle.Action.Nodes/DamageScaleBaseOnDistance.Execute`（#100387，`0x181172ed0`）所需的指令摘录。`0x181172fbf–0x181172fe2` 读取配置指定的源与目标；`0x181173195–0x181173253` 三次读取 blackboard 的 FP 参数，其中第一个读取以 `_minTriggerDistance`（`+0x2c`）为缺省，最后一个以 `_maxScale`（`+0x28`）为缺省。以下结合原表三个参数与算术角色确定其对应关系。
- `0x18117326b`／`0x18117328b` 读取双方 `VisualObject.get_mapPosition`，在 `0x181173290–0x181173311` 计算平面坐标差平方和的平方根。`0x181173321` 检查 `_reverseDistance`（`+0x30`），本配置走 false 分支：`0x181173360` 取 `min(D,max_dist)`，`0x1811733d5–0x1811733ef` 减去 `min_dist` 后与 0 取 max；`0x181173438–0x181173474` 乘 `damage_scale`、除以 `max_dist-min_dist`、再加 1；`0x181173482–0x181173491` 乘现有 Modifier.value 并写回。

因此令 `D` 为伤害输出阶段双方当前二维位置的欧氏距离，输出伤害乘区为：

```text
1 + damage_scale * max(0, min(D, max_dist) - min_dist) / (max_dist - min_dist)
```

在本配置中，`D ≤ 1` 时无加成，`1 < D < 4.5` 时线性提升，`D ≥ 4.5` 时乘以 1.15。项目以二维位置和数值公式表达此语义，不要求复刻原生 FP 位级运算。

## 复查

[archive.json](archive.json) 登记材料及原生方法选择器。原生取证工具按 PE 的 `.pdata` 区间截取函数；此函数含多个连续区间，必须继续读取下面的地址，不能把第一段末尾当作完整方法。用与归档一致的客户端指纹复跑：

```sh
skill=.agents/skills/arkbattle-native-research
# game 指向匹配归档指纹的 Arknights 安装目录。
work=/tmp/deadeye-distance-replay
uv run --locked "$skill/scripts/native.py" --game "$game" --out "$work/body.json" disasm 100387
for address in 0x18117318d 0x181173280 0x1811732fc 0x1811734b0; do
  uv run --locked "$skill/scripts/native.py" --game "$game" --out "$work/$address.json" disasm-at "$address"
done
```

指令摘录仅涉及上述原生常规分支，未执行游戏或验证运行时 XLua 替换。事件配置和数值来自仓库固定原表，未将两者声称为实战帧测。
