# 单张牌的离线判别实验

[verify.py](verify.py) 用 Unicorn 2.1.4 隔离执行 PC x64 的 `DeckSelector.Verify`（#67689，0x18071ee90）、`CheckProfessionMask`（#80551）及 Card 原生 getter。脚本校验 DLL 和 metadata 的 SHA-256。[原始结果](verify-result.json) 共 18 组，前九列为构造的输入（普通角色恒无限，主人标志和 Token 专属开关仅对 Token 生效），余列为原生返回值。没有启动客户端。

按 `config-filters.json` 取参数。以下四元组依次是职业掩码、要求在手、要求在列表、排除被卡牌状态隐藏。标签为空，其他布尔位全关。松桐 S2 两个动作同参，两人的策士 X 也同参。

| 样本 | 状态隐藏 | 隐藏 | 在列表 | 在手 | 凛御银灰 S3 主 639/010 | S3 右 35/010 | 松桐 S2 20/001 | 策士 X 639/111 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 重装 READY | 0 | 0 | 1 | 1 | 1 | 0 | 1 | 1 |
| 重装 READY，排除 | 0 | 0 | 1 | 0 | 1 | 0 | 1 | 0 |
| 重装 READY，有隐藏键 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 0 |
| 医疗 READY | 0 | 0 | 1 | 1 | 1 | 0 | 0 | 1 |
| 医疗 READY，排除 | 0 | 0 | 1 | 0 | 1 | 0 | 0 | 0 |
| 近卫 READY | 0 | 0 | 1 | 1 | 1 | 1 | 0 | 1 |
| 近卫 READY，排除 | 0 | 0 | 1 | 0 | 1 | 1 | 0 | 0 |
| 重装 USING | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 |
| 重装 RESPAWNING 或 QUEUING | 0 | 0 | 1 | 1 | 1 | 0 | 1 | 1 |
| TOKEN READY | 0 | 0 | 1 | 1 | 0 | 0 | 0 | 0 |
| TOKEN READY，notShowInDeck | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 |
| TOKEN READY，主人离场 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 |
| TOKEN QUEUING，有限库存为零 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 |
| TOKEN READY，无限、忽略出战排除、永久不列出 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 |
| 重装 NONE | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 |
| 术师 READY | 0 | 0 | 1 | 1 | 1 | 1 | 0 | 1 |
| 重装 RESPAWNING，有隐藏键 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 0 |

同一 READY 重装只改 `m_isExcludedFromBattle`（+0x131），列表资格仍在，手牌资格消失。改为仅有一个隐藏原因时，两项资格都消失，但槽 14 的状态隐藏仍为假，松桐 S2 的 Verify 仍通过。两张 TOKEN READY 基准牌有库存、主人存活，都在四组职业掩码之外，只有 getter 对照可区分其列表门槛。

实验直接填充卡牌状态、职业、隐藏原因数、Token 标志和虚表槽 4/6/7/14。关闭 XLua，设 `enableBattleDeckHiddenReason=1`，回退隐藏位为 0。仅替代元数据初始化、配置单例取得、空地图标签数组取长度。未执行状态生成、上游候选遍历、排序和施加效果，不能由单卡通过推定最终命中或组合在实战中可达。

在仓库根目录设置 `game` 为含 GameAssembly.dll 的目录、`batch` 为本证据目录，使用安装了 unicorn==2.1.4 的 Python 3.11+ 复跑。

```sh
PYTHONPATH=".agents/skills/arkbattle-native-research/scripts${PYTHONPATH:+:$PYTHONPATH}" \
  python3 -B "$batch/verify.py" "$game" | cmp - "$batch/verify-result.json"
```
