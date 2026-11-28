# 普通仇恨权重比较的定向补证

2026-11-29。本批只补齐 Case 33 §5 普通 `HATRED_DES` 的比较间距、闭合泛型静态阈值和 FP 转换；已有候选排序／虚 getter／路线原体直接复用 [2026-11-09 priority](../targeting-pipeline-20261109/priority/README.md)。

## 来源与范围

Windows x64，metadata v29。DLL SHA-256 `cf7956bf88a61986859ef55c026d231713e2d12cf69ffd9a19779ab491cf76ff`，metadata SHA-256 `e58fb854ae519bc22f7d8bc7ac83502425a51b896a907a3374f5215202f9caa5`。与前次 priority 相同；工具拒绝不同指纹。本轮没有执行游戏或验证活跃 XLua、所有派生实体的覆盖或实际特殊内容组合。

`native.json` 保存 MetadataRegistration 中 MethodSpec、泛型方法表行及指针表槽，绑定已知 `WeightedTarget<Entity>.CompareTo` 使用的共享引用类泛型体和新取得的同类 `.cctor`。另存静态构造体、float→FP 转换体、比例常量和 `FilterUtil` 两处跳表原始读取。比较的完整原体仍使用历史 priority/native.json 的 `weighted-compare`，不重复提取。

| 证据锚点 | 作用 |
| --- | --- |
| `0x180a2b050`／`0x180a2167c` 第四项（索引3） | `HATRED_DES=4` 选择仇恨比较间距（普通 Filter 与 helper）。枚举另见 [历史 selection enums](../effect-immunity-20261021/selection/enums.json)。 |
| `0x180a2b441–0x180a2b470`（历史 FilterUtil..cctor） | 仇恨间距静态字段 `+8` 取 float32 0.1 再转 FP。 |
| MethodSpec 209649、genericMethod index 188470、`0x1857962a0` | `WeightedTarget<T>..cctor` 共享引用类泛型体；`0x18579635e` 将 `s_bigEnoughGap` 写 0xf4240。 |
| `0x18695e180` | 原生 float→FP 乘数 2^32，截断 float32 到 int64。 |
| `0x185795b26–0x185796138`（历史 weighted-compare） | 双方绝对权重大于／小于阈值的不同分桶分支，等于阈值或跨区间则原权重比较；UID 在比较并列后读取。 |

## 复跑

从仓库根目录输出到独立目录：

```sh
UV_CACHE_DIR="$PWD/.cache/uv" uv run --locked --offline \
  docs/research/evidence/targeting-hatred-20261129/extract.py \
  --game '/mnt/c/Program Files/Hypergryph Launcher/games/Arknights Game' \
  --out .cache/native-research/targeting-hatred-replay
```

闭合泛型指针表的绑定以现有已确认的 CompareTo 原生指针及其唯一文件中匹配位置为锚点，并同时核对 MetadataRegistration 的共享类型参数为 object；实际 Entity 闭合调用的绑定使用旧批次 generic-bindings.json。构造体通过传入泛型 context 写对应闭合类型的静态字段。属于固定镜像的专用选择器；更换客户端须重新定位。普通 Q32.32 计算与 float32 转换的位级边界不等于直接使用 JS `number`，本批未模拟整个 FP 溢出行为。
