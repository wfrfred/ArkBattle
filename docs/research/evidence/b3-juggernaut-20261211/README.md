# 不屈者 · 斥罪与“暴躁铁皮”

2026-12-11。结论见 [Case 76](../../cases/76-juggernaut-barrier-and-death-blast.md)。国服原表固定于 `9a71210244df6a1db918b9637a43418c4727a5fd`。实际客户端 DLL SHA-256 为 `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`，metadata v29 为 `b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`。普通静态分支，未进行实机或在线 XLua 验证。

| 证据 | 选择范围与复读入口 |
| --- | --- |
| [国服表](tables.json) | 六个文件的路径和原始 SHA-256。按角色 ID、各技能 ID、三件非初始战斗模组及各阶段候选读取，保留技能十级与专属召唤接口。范围 1-1、x-4 及小睡和沉睡原表独立查取。 |
| [Prefab](prefabs.json) | 五个 Bundle 中所选角色、技能、模组和铁皮的死亡弹道。每行的 file/pathId、scriptFile/scriptPPtr、对象 SHA 和 value 分别为容器身份、脚本引用、字节指纹和解码值；Charpack 本体、技能根、模组棋盘条件、弹道停止检测共同决定语义。用 assets.py 对 sources 中的包按这些 file/pathId 提取；字段解码见[既有 TypeTree 读取器](../targeting-pipeline-20261109/content/extract_content.py)。 |
| [Holder](holder.json) | 配置文件所记 CAB、PathID 和对象哈希；在解码的 _templates 数组按 index、key 复取。斥罪 #5546–5554、#7044；铁皮 #4859–4861；两种 switch_mode 模板。盾量、反伤、技能增益的事件和优先级分别保留。 |
| [角色动作](animation.json) | 两个默认 chararts 包，所选 Mapper、骨架对象、动画时长和事件帧。斥罪前后引用分别登记；铁皮为单个战斗骨架，Mapper 明确 Attack/Skill 两键。原始战斗能力引用与时间模式见 Prefab。 |
| [客户端](native.json) | AdjacentAllyToggleChecker #95684、#95686–88、#95690–91 验证部署刷新、职业掩码与方格距离。#101505 从根格创建弹道，#73386 以虚调用读寿命，SimpleProjectile.GetLifeTime #73532 在 0x180978db0 根据 +0x1a8 决定是否读黑板，此处实参为 false，0x180978e0a 读 +0x1a4 的 0.7。附字段偏移、实际事件常数与反汇编选区。 |
| 同类原生路径 | [同步命中与有源附伤](../pioneer-context-20261211/README.md)、[反伤](../liberator-20261211/README.md)、[标准异常枚举](../core-abnormal-audit-20261209/enums.json)。社区公开数值与玩法见 [PRTS 斥罪](https://prts.wiki/w/斥罪)与 [PRTS 铁皮](https://prts.wiki/w/“暴躁铁皮”)。 |

在仓库根目录，将 game 指向本机客户端安装目录。结果可由[归档清单](archive.json)重放。已核对八包、九个方法，零不可用选择器。重放的包索引不代表执行了游戏或重建了所有专用解码。

```sh
skill=.agents/skills/arkbattle-native-research/scripts
batch=docs/research/evidence/b3-juggernaut-20261211
python "$skill/archive.py" --batch "$batch"
uv run --locked "$skill/replay.py" "$batch" --game "$game" --out /tmp/b3-juggernaut-replay
```
