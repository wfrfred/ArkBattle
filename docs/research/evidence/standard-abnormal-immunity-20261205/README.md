# 标准异常免疫／反制：身份、停顿例外与麻痹震颤

2026-12-05。目的：区分标准沉默、战栗、束缚、沉睡、停顿、恐惧、诱导及麻痹的普通异常/组合异常身份；尤其区分「麻痹层消耗」和「震颤实际中断攻击」，补充已有 Case 19，而非设计新全局异常系统。

## 证据与范围

- [configuration.json](configuration.json) 摘录仓库第三方原表镜像 `9a71210244df6a1db918b9637a43418c4727a5fd` 的三个来源、准确 JSON Pointer、原文件字节和 SHA-256。普通 BuffDB、模板数据、适用特定危机词条分别保留原值；这不是本机 Holder 或实机录像。
- 异常枚举复用[原件](../projectile-lifecycle-20261021/presence/abnormal-enum.json)，普通 Immune / Anti 全件拒装和净化路径复用[免疫报告](../effect-immunity-20261021/immunity/REPORT.md)，最新的普通 flag 查询见[冷与抗性证据](../cold-state-resistance-20261204/README.md)。沉睡组合见同一 Case19 §5。社区 [PRTS 异常效果](https://prts.wiki/w/异常效果)（2026-12-05 查阅）作为枚举名称和实际行为交叉参考。
- [native.json](native.json) 与三个 continuation 摘录（[0x180aecdb1](block-0x180aecdb1.asm)、[0x180aecdec](block-0x180aecdec.asm)、[0x180749d50](block-0x180749d50.asm)）是当前 Windows x64 IL2CPP v29 的单点补核，DLL SHA-256 `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`、metadata SHA-256 `b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`。与 Case25 最近补核的二进制同指纹；不核实活跃 XLua。

## 关键配置和原生点

标准模板映射在 Case19 §9 中维护。下列部分特意只保留能区分实现的证据：

- `palsy[stack]` 的 ON_ABILITY_START 检查 PALSY Immune 为假才能创建 `palsy_trigger`；ON_BUFF_TRIGGER 则先创建独立 `palsying`（`_failIfNotAdded=false`），处理减层（普通路径直接减一，特殊留层 Buff 另走概率），再调用 TriggerPalsy。标准神经爆发程序检查 PALSY Immune 后才创建层数，元素伤害节点不在这个条件内。
- TriggerPalsy.Execute #103263 在 0x181232de1–def 调 Entity 的虚方法 slot134；当前 Entity.OnTriggerPalsy #68249 的普通体无操作，Enemy.OnTriggerPalsy #78796 在 0x180aecda2 调 get_isPalsying，0x180aecda9 在 false 分支直接跳 0x180aece46 return；true 分支检查 combatAbilityCasted，0x180aece09 DoFinish(reason=4)，随后状态机请求 0x10。getter 0x180749db9–dc6 查询普通有效 flag40 (PALSYING)，不是 PALSY。故仅在无其他有效 PALSYING 的条件下，震颤被 Anti 拒装或普通 Immune 抑制时仍消费麻痹层，但该 TriggerPalsy 不取消攻击、不请求 PALSY 状态。若已有其他来源的有效 PALSYING，getter 仍可能为 true；不是以某次入站 Buff 非空为条件。
- `enemy_tjgly_dive` 中 `enemy_tjgly_diving` 同时列出两个不同的 PALSY／PALSYING Immune 与 Anti；`enemy_stmkgt_t[reborn_bomb]` 的 `stmkgt_invincible[hero_bomb]` 只列 PALSYING，不列 PALSY。`immune_by_respawn_cnt` 的 `common_palsy_immune` 则显式同时列出两者（不是普通 PALSY 免疫内部自动包含 PALSYING）。
- `immune_by_respawn_cnt` 中 `common_sluggish_immune` 是无 flag / immune / anti / 属性的 INFINITY DEFAULT，overrideKey=`sluggish`，priority_flag=10；同类停顿 BuffDB 使用同 key 的 DEFAULT（priority=-1），属性直接为 MOVE_SPEED FINAL_SCALER -0.8。危机词条 `enemy_patrt_5` 实际配置向 `enemy_1506_patrt` 的 `enemy_immune_by_respawn_cnt` 传 `sluggish_immune=1`、respawn_cnt=0。原表程序表达的是同覆盖组高优先级的空项，不是异常反制。具体运行时覆盖组沿用 Case01；未额外核对该危机 Rune 的安装 Prefab 链。
- 恐惧／诱导标准模板设置目标在 START，撤销或其他清理在结束阶段；实际路线选择由有效 FEARED／ATTRACTED 控制，复用 Case13 及既有控制材料。本批不重新闭合其 Cursor 暂停/重启内部历史。

## 复跑

从仓库根目录运行，在正确镜像 revision 下输出到独立位置：

```sh
batch=docs/research/evidence/standard-abnormal-immunity-20261205
skill=.agents/skills/arkbattle-native-research
python -B "$batch/extract.py" /tmp/standard-abnormal-mirror.json
export UV_CACHE_DIR="$PWD/.cache/uv"
# game 设为与本批指纹匹配的客户端安装路径
uv run --locked --offline "$skill/scripts/native.py" --game "$game" disasm 103263 78796 68249
for addr in 0x180aecdb1 0x180aecdec 0x180749d50; do
  uv run --locked --offline "$skill/scripts/native.py" --game "$game" disasm-at "$addr"
done
```

本机 uv 离线 wheel 索引缺项，实际使用 Python 3.15.2 + 已解包的 capstone 5.0.7 cache (`PYTHONPATH`) 执行共享 native.py/Native，未另装依赖。所选 PE .pdata 片段由共享工具输出；入口保存 JSON 原件，continuation 只保留指令和片段指纹。未穷尽热更新或其他特化程序。
