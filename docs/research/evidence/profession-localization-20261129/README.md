# 职业与子职业英文名称（2026-11-29）

## 来源与选择范围

- 国服：本地 `assets/arknights-game-data`，提交 `17759cc8cdf37388414145d16262a3a06f3ab25e`，`zh_CN/gamedata/excel/uniequip_table.json`。
- 英文客户端镜像：ArknightsAssets/ArknightsGamedata，提交 `e0cd8f274ffbcf57ed0b0684cb681620478ffe0e`（2026-11-16 UTC），`en/gamedata/excel/uniequip_table.json`。
- [mapping.json](mapping.json) 记录源文件 URL、原始字节 SHA-256、匹配结果及八职业的英文配置文本引用。英文分支名读取 `subProfDict[*].subProfessionName`，以原始 ID 对齐 `subProfToProfDict` 的职业掩码；职业名由同一敌我编队限制的 `missionList` 参数与英文描述交叉核对。仅保留名称及原文路径，不存整表。

国服表的 72 个实际职业分支中，71 个在该英文快照有同 ID、同职业掩码的条目；仅 `supportiveranger` 无对应项。字典中的占位和非干员条目不纳入实际职业分支。结果的 `profession`、`subProfession` 是项目统一英文格式的映射，非原生字段；未本地化的 `SUPPORTIVE_RANGER` 为暂用名。没有实机核对 UI，不能据该快照证明之后版本仍无英文翻译。

## 复跑

下载相同版本的英文镜像到临时文件（URL 见 mapping.json），确认本地国服子模块版本，然后在仓库根目录运行：

```sh
python3 docs/research/evidence/profession-localization-20261129/extract.py \
  assets/arknights-game-data/zh_CN/gamedata/excel/uniequip_table.json \
  /tmp/arkbattle-localization-en-uniequip-table.json \
  /tmp/arkbattle-localization-replay.json
cmp docs/research/evidence/profession-localization-20261129/mapping.json /tmp/arkbattle-localization-replay.json
```

资料镜像不是官方发行文档，本批只核对其提取的客户端名称与分类标识，不推断分支运行行为。
