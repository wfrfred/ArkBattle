# 寒冷与冻结：状态免疫和派生属性

取证日期：2026-12-04。仅读取当前安装客户端 Holder 配置和仓库固定 BuffDB 镜像，复用既有原生免疫及事件枚举证据；未新增反编译、运行游戏或核实活跃 XLua。结论维护于 [Case 19，§6](../../cases/19-effect-selection-and-immunity.md#6-寒冷冻结的派生属性与升级2026-12-04-补核)。

## 来源、选择范围

- 本机 `Arknights_Data/StreamingAssets/AB/Windows/config/buff_template_holder.53b453.ab`：2255782 字节，SHA-256 `68898e5ca657dffd4e9585c51688fd07aa5526d3dfed426a4f64cb1c1cb1251d`；SerializedFile `CAB-7983df61b3ae63c96fb4e076fc3d80af`，PathID `6070581171229484677`。直接解析 Unity 类型树和模板动作的 SerializedState；仅保存五个完整相关模板（索引 733、978–981）及对象指纹。
- 仓库固定提取镜像 [buff_table.json，17759cc8](https://github.com/Kengxxiao/ArknightsGameData/blob/17759cc8cdf37388414145d16262a3a06f3ab25e/zh_CN/gamedata/buff_table.json)：176162 字节，SHA-256 `836e1fa34398d7abcbbff7d044d7fc0e425bf628a71017c6dd05a96c4fbb79ec`；仅投影九个相关条目，不作为本机 Holder 内的数据。
- 原生查询、启用及 Anti 拒绝证据沿用 [2026-10-21 归档](../effect-immunity-20261021/immunity/REPORT.md)；事件枚举沿用 [2026-11-15 归档](../reception-stages-20261115/pipeline/native.json) 中 ON_BUFF_START=0、ON_BUFF_TRIGGER=2、ON_BUFF_ENABLE=24、ON_ABNORMAL_FLAG_DIRTY=30、ON_BUFF_LATE_ENABLE=32（例如 ON_ABNORMAL_FLAG_DIRTY 位于第 107115 行）。旧批次地址不代表本机当前二进制；不在本批重新核实。
- 社区 [PRTS 异常效果](https://prts.wiki/w/异常效果) 是机制交叉参考，不作为免疫分支及派生属性生命周期的直接证据。

## 关键配置

| 模板／索引 | 事件 | 直接配置 |
| --- | --- | --- |
| e2c_cold / 978 | 0 | CheckContainsBuff(e2c_cold/e2c_freeze)，再 CheckAbnormalImmune(FROZEN, isUnset=true)；成立才创建 e2c_freeze、结束 e2c_cold。 |
| c2e_cold / 979 | 24、30、32 | CheckAbnormalFlag(COLD) 不成立时 FinishDerivedBuffById(c2e_cold[debuff])；无 freeze Holder 且有效 COLD、未有 debuff 时创建该派生项；有 Holder 且有效 FROZEN 时结束该 ASPD 派生项。 |
| c2e_cold / 979 | 2 | 创建 c2e_freeze[holder]；有效 FROZEN 时结束 c2e_cold[debuff]。 |
| c2e_freeze[holder] / 980、c2e_freeze[double_cold] / 981 | 24、30 | CheckAbnormalFlag(FROZEN) 成立且无派生项时 CreateBuffById(c2e_freeze)，失败时 FinishDerivedBuff。 |
| immune_common / 733 | 0、1 | 创建／结束 immune_common[derived]；普通 Immune 包含 FROZEN、STUNNED、SILENCED、LEVITATE，不含 COLD，无 Anti。 |

镜像 e2c_cold 同一 Buff 直接带 COLD 与 ATTACK_SPEED ADDITION −30；e2c_freeze 只带 FROZEN；c2e_cold[debuff] 独立带 ATTACK_SPEED ADDITION −30；c2e_freeze 独立带 MAGIC_RESISTANCE ADDITION −15（及 DEF FINAL_ADDITION 0）。两项派生属性 Buff 无异常标志。

## 复跑

从仓库根目录运行，`game` 指向已核实的同版本客户端安装根。输出到独立目录，不覆盖归档：

```sh
python -B docs/research/evidence/cold-freeze-immunity-20261204/extract.py \
  --holder "$game/Arknights_Data/StreamingAssets/AB/Windows/config/buff_template_holder.53b453.ab" \
  --buff-table assets/arknights-game-data/zh_CN/gamedata/buff_table.json \
  --out /tmp/arkbattle-cold-freeze-replay
```

脚本校验两份输入指纹，复用研究技能 UnityFS 解析及 [已归档类型树解码器](../attack-addon-order-20261102/content/decode_content.py)。`selected-templates.json` 和 `buffdb-mirror.json` 分别保存原生配置和镜像条目；不复制大资源。

## 推断及限制

结合既有普通 Immune 抑制有效 flag、并不普遍禁用整个 Buff 的原生路径，标准敌方寒冷／冻结派生属性预期随有效标志撤销；但标准我方 e2c_cold 的本体属性没有同样的显式条件，单独 COLD Immune 预计不移除攻速减益，Anti 则是不同机制。冻结 Immune 还在 e2c_cold 开始动作明确阻止升级。这是已选配置及既有原生机制的推断，不宣称所有内容或其他版本同样，更未直接复核 CheckAbnormalFlag 节点的当前机器指令或完整生命周期。
