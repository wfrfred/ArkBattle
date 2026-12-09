# spareShot：普通计数器的免扣余额与名义消费事件

2026-12-10，[Case09 §12](../../cases/09-skill-mechanisms-and-requirements.md)。本次仅核对 ON_ABILITY_START 的公共模板能否免扣余额、取消是否遗留该决定、免扣是否仍派发计数消费通知。沿用[公共组清单](../core-standard-groups-20261209/README.md)的模板与覆盖关系，不重复提取资源。

Windows x64 Steam 客户端 metadata v29，DLL SHA256 `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`，metadata SHA256 `b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`。仅所选静态普通分支，不是战斗运行记录或 XLua 验证。

| 选择器 | 关键语义与锚点 |
|---|---|
| CharSkillNotCountTimes.Execute #102097 | 目标解析为 Character，skill 需为 CastSkillWithLimitTimes；0x1811dd571 读黑板概率（模板参数 prob），0x1811dd64c / 0x1811dd65c 调用 Dice，0x1811dd66f 将实际 bool 结果传给 NotCountTimes，含失败 false。 |
| CastSkillWithLimitTimes.NotCountTimes #75094 | 0x1809e106b 获取计数器来源，0x1809e1075 读当前 progressSource，非空时 0x1809e1093 转交给计数器。 |
| AbilityEventCounter.NotCountTimes #97530 | 0x181063ed0 得当前 ability，0x181063f02 调用其 slot 20 bool 资格 getter，为真才在 0x181063f09 写 `m_notCountNext +0x59` 为传入 bool。旧版 [Ammo 证据的 Ability 类型](../ammo-cancellation-20261105/native/native.json) 中该 slot 为 isAffecting；本次不枚举所有子类的覆盖。 |
| AbilityEventCounter.OnEvent #97515 | 0x181064309..0x181064362 先向 OnCountEvent 扩展点传本次事件、当前计数及 notCount 检查结果；0x181064373..0x1810643ce 对配置 countEvent 与 ignore / triggerOnce 作资格判断后调用 slot 16 DealCountEvent，免扣标志不阻止这一调用。 |
| DealCountEvent #97517、GetExpendCount #97518、GetConsumedCount #97519 | 0x181063921 处理免扣表现；0x18106394e 调 slot 17 GetExpendCount，后者在 0x181063baf..0x181063bc4 对 flag=true 返回 0、否则返回配置 expendPerTrigger；0x181063957 写累计计数。**随后即使免扣仍调用 slot 18 GetConsumedCount (0x18106397f)，普通实现 0x181063b4f 直接返回 expendPerTrigger，不读取 flag**，0x181063989 调用 OnEventCountConsumed。 |
| OnEventCountConsumed #97536 | 0x1810641db 保存传入 count，0x1810641e1 取 owner，0x181064268 将事件 0x35 派至 BattleController.eventPool；这条路径没有余额变化或免扣 flag 的过滤。 |
| OnEvent #97515、OnCastStart #97516 | ON_CAST_END=3 或 ON_DETACHED=1 均在 0x1810643e1 清 `m_notCountNext` 及邻接标志，不取决于正常/中断原因；另有配置允许 event=6 清标志；OnCastStart 0x181064049 清的是 ignoreCountEventUntilCastEnd 而非免扣标志。事件枚举 3/1 及灰烬中断普通结束路径沿用旧批次证据。 |
| ConsumeEventCount #97533 | 另一路显式计数消费在 0x18106384f 写计数，0x181063852..0x181063865 在 bool 允许且正增加时通知；所见普通分支不读免扣标志。不得把 spareShot 推广到所有直接耗弹入口。 |

由此能区分 **本次余额实际减少量为 0** 与 **名义消费事件仍报配置计数**，而非先扣再返；也不能断言任何监听者都收到零次事件。具体监听者过滤、特殊计数器覆写、自定义显式操作及所有内容资格不在本批范围，未调查视听表现或同帧竞态。

## 复查

[counter-path.json](counter-path.json) 保留完整选定指令、地址、区间和片段字节哈希，长共享地址的非相关方法别名已过滤；不当作完整别名列表。[counter-fields.json](counter-fields.json) 保留所选实例字段与相关方法签名/slot。非本问题的 hotfix-only 尾部及相邻填充不保存。

```sh
skill=.agents/skills/arkbattle-native-research
game="$HOME/.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights"
batch=docs/research/evidence/p1g-spare-shot-20261210
export UV_CACHE_DIR="$PWD/.cache/uv"
uv run --locked "$skill/scripts/replay.py" "$batch" --game "$game" --out /tmp/p1g-spare-shot-replay
```

具备 Capstone 5.0.7 的同一 Python 环境可直接运行 `python "$batch/recheck.py" --game "$game"`。历史资源按公共组批次指纹及选择器复查。

本次定向复查已通过：以当前客户端和 Capstone 5.0.7 运行 recheck.py，选定片段字节、指令、字段和相关方法身份匹配历史记录。
