# 行医 · 纯烬艾雅法拉

2026-12-11 核对普通战斗静态配置。结论、适用条件和复验场景见 [Case 87](../../cases/87-eyjafjalla-elemental-healing-and-shared-barrier.md)。公共说明取自 [PRTS 固定修订](https://prts.wiki/index.php?title=纯烬艾雅法拉&oldid=446430)，对照氤氲刷新样本、S1 的 EP 光环、S2 再施放及后部署、S3 同轮未治疗优先。未采集游戏运行轨迹或热更新程序。

- [tables.json](tables.json) 给出五张原表指纹、固定镜像版本，按 char_1016_agoat2、skchr_agoat2_1～3 和 charEquip 列表取原对象；001 是无战斗 phases 的原始标识。保留十级技能及两模组全候选、阶段面板、范围格。
- [prefabs.json](prefabs.json) 记录 107 个实际组件，CAB、PathID、对象哈希与 MonoScript 引用精确到源包。通过角色四模式和共用方向天赋、三技能根、装备 part、两类 logic 弹道构建，并排除纯外观组件。Y 的 ConstBoxRange、两个验证器、范围标记，和两种技能治疗选择几何分别登记。
- [holder.json](holder.json) 保留实际 BuffTemplateHolder 中十六个模板的索引、完整事件节点及模板优先值，包含 S1 的 ep_heal_when_trigger。S2 的值池和接收反应是两个实例，事件优先值取自模板级字段。纯数据模板 empty 不具有新行为。
- [animation.json](animation.json) 保留默认外观前后 Mapper→骨架映射、两份使用的骨架载荷 SHA-256、动画时长和事件。按 30 帧/秒读取；小数浮点误差取最近原帧数。
- [native.json](native.json) 保留所选方法窗口 SHA-256 与指令摘录。#94070、#94065、#94097 对照动作表与双资源次序；#64595 对照 ON_SPELL_ON 在逐人输出之前；#77136/#77138 对照次级标记优先筛选和回退；#94080/#94089 给四个追加段和按 m_animScale 缩放的延迟；#97374/#97377 对照施法结束清标；#102819/#102536/#103090 分别验证 OR、最小 EP 比、恢复中判定。原有 #99225 的扣池先于 EP 准入另见[接收管线](../reception-stages-20261115/pipeline/findings.md)，不重复归档。每个新方法仅用于所列判定。

在仓库根目录把 game 设为相同版本游戏目录，复查配置与原生选择器。通用配置校验器比对全部选择对象和事件；模板优先值可从同一已验证 Holder 对象的对应 index 读取。

```sh
batch=docs/research/evidence/b4-wandering-medic-20261211
work=/tmp/eyja-config-replay
scripts=.agents/skills/arkbattle-native-research/scripts
mkdir -p "$work"
sed -e 's@^ROOT = .*@ROOT = Path.cwd()@' -e "s@^BATCH = .*@BATCH = ROOT / '$batch'@" -e 's/flametail-prefabs.json/prefabs.json/' -e 's/flametail-holder.json/holder.json/' docs/research/evidence/pioneer-context-20261211/replay-flametail-config.py > "$work/check.py"
python -B "$work/check.py" --game "$game" --out "$work/checked.json"
python -B "$scripts/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$scripts/replay.py" "$batch" --game "$game" --out "$work/native"
```

[归档清单](archive.json)
