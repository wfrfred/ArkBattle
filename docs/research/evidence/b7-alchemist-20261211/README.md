# 引星棘刺炼金单元与围绕区域

2026-12-11 · [Case107](../../cases/107-alchemist-moving-fields-and-polygon.md) · [PRTS](https://prts.wiki/w/引星棘刺)（当日读取，未假造修订号）。静态事实仅限所见客户端 fallback。无实机运行或 XLua 覆盖验证。

| 文件 | 选区与来源 |
|---|---|
| [config.json](config.json) | 固定镜像 character/skill/battle_equip/uniequip/range 五表路径、字节指纹；char_1039_thorn2、三技能全十档、两天赋及 X/Y 部件、三个 range、tokenKey=null。 |
| [prefabs.json](prefabs.json) | 实际 charpack 模式、技能/模组部件、projectile_chr_thorn2 各逻辑运输及范围行为；源 Bundle SHA、CAB+PathID、脚本 PPtr 与对象摘要。删去纯 graphic/表现行，保留实际逻辑与选择器。 |
| [holder.json](holder.json) | buff_template_holder 的实际 #5026–5037、7361–7362、216 heal_scale；事件节点及子 Buff 属性、竞争、周期、来源等参数。 |
| [animations.json](animations.json) | 实际 chararts Mapper 4402703691493289474 → 两侧 Skeleton 3764134982282658228/5269877676467592278。45帧 Attack15、Skill18、Skill_2 17、Skill_3_Loop21。 |
| [native.json](native.json) · [tails.json](tails.json) · [cache-type.json](cache-type.json) · [extra-type.json](extra-type.json) | 仅补配置无法回答的快照尺度/增长/移动/特殊投射物链接：#73128/29/31、#73537–39/46/47/55、#98287、#89378/82、#90171/72/74。字段映射、指纹和分支地址保留；多余同地址别名列表截断。 |
| [polygon.json](polygon.json) · [polygon-tails.json](polygon-tails.json) | #73556/57 去重及链接清理、#76370/73 凸包/线盒、#89270 抵达构造区域及 #75612–14 按行列核实通行。 |

## 复跑与主要证据定位

- CacheAtkToBBBehaviour #73128 0x18094c6c2–c740：m_originAtk=有效 ATK，另存 m_originAtkScale，RegisterExtraBlackboard；#73131 0x18094ca47–cab6 读取/增加倍率至最大，非缓存 ATK 逐秒加固定值；Holder7362 event107 将 cached_atk×atk_up 写回。NoSourceDamage 的独立倍率既有 [Case38](../../cases/38-damage-classification-and-permissions.md) 与 #99151 已归档普通公式，避免重复通用分析。
- #90171 0x180e61629/669/6fb 分别读速度、remaining_time及来源 mapPosition；#90172 0x180e613fc–144b 归一化抵达点相对固定起点方向，1512前重置时钟；#90174 0x180e61968 位置更新；#89378 0x180e1bbac–bc03 半径乘扩大率后读取独立 duration；#89382 0x180e1c5e4–c623 增长并 UpdateExtend。
- #98287 0x18109e987 event4 → castTargets → 0x18109eb8a CreateProjectile → ec22 AddRangeTiles。#73555 0x18097b501–67b 获取当前有效额外锚；#89270 0x180e0f666–6ac 取 polygonRangeTiles 构建碰撞范围，实际 AttachToTarget 延0.5s，脉冲不等待完整间隔。
- #73547 0x18097ad52–adee 剔除已停止链接并按当前锚身份、来源是否有效与链接集合为空决定停止；#73537 Retire 先 ClearCurrent、再 UpdateState。#73557 0x18097b914 在 polygon stop 路径更新锚状态；#75612 0x180a096a8/983a 对全图行列检查，#75613/14 调用 CheckTileValid/CheckPassable。道路不按可部署格数。
- 原表选择可按 config.json 的路径键重取；Prefab/Holder 用 assets.py 定向索引及对象选择，记录的路径、CAB、PathID 和摘要核对；动画 mapper/asset/skeleton 绑定链以已选 chararts 再取。native.py disasm 各方法，必要地址按 disasm-at；保持静态证据范围。

~~~sh
skill=.agents/skills/arkbattle-native-research/scripts
batch=docs/research/evidence/b7-alchemist-20261211
work=.cache/research-batches/b7-alchemist-work
python -B "$skill/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/replay.py" "$batch" --game "$game" --out "$work/replay"
~~~

game 取 .cache/local-environment.md。回放不恢复专用 Prefab 解码、热更新或真实对局。

本批归档 44 个方法（含类型元数据方法）及2个类型、6个 Bundle；实际 replay unavailable=0，链接检查通过。
