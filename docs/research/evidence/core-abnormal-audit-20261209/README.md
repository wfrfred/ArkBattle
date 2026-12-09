# 当前异常身份与标准不死证人

2026-12-09。为 Core 覆盖审计核对全部 flag／combo 常量及若干能改变标准机制身份选择的原表配置，不重做客户端行为反编译。非实机、未检查热更新。

- [enums.json](enums.json)：当前 DLL／metadata 指纹及 v29 一字节压缩有符号整数常量，AbnormalFlag 0–45（E_NUM=46）与已有 2026-10-21 证据一致，AbnormalCombo 多 NIGHTMARE=3（E_NUM=4）。不从旧镜像 enum 名推断当前值。
- [specter-prefab.json](specter-prefab.json)：实际普通幽灵鲨 `skchr_ghost_2` 的三份根组件，Bundle `[uc]skills.9ad938.ab`，SerializedFile 与 PathID／对象指纹均保留。`-4966655046772306389` 的 `_buffs.Array[0]` 是 `ghost_s_2`，携带 UNDEADABLE(6)、攻击属性、无 Anti 或 Immune、empty 模板；`8232165838470860331` 则有独立 stun。固定镜像角色 `char_143_ghost` 的技能引用及数值见既有[角色配置](../unit-audit-20261110/control-terrain/configuration.json)；临界归零前干预和最终不死下限复用 [Case11](../../cases/11-damage-apply-and-hp-application.md)。由此可区分普通持续不死与特定归零消费、单笔非致命；无需另一套普适生命状态机。
- [configuration.json](configuration.json)：原表镜像 `9a71210244df6a1db918b9637a43418c4727a5fd` 的选中模板摘录。`ubodst_light_creator`、`ubtower[fire]` 均创建 `ubodst_light`，同时携带 INVISIBLE Immune 和 Anti；`enemy_tjgly_dive` 同时配置 DISARMED、DOZE 等 Immune 和 Anti（既有档案已含该实例）。`cosgia_t_1` 另显示单独 DISARMED 普通 Immune。普通 Anti 匹配实际 raw flag，不能把反隐对 CAMOUFLAGE 的抑制扩张成 Anti 也净化 CAMOUFLAGE。
- 其他选中例子表明 INVINCIBLE、ALLY_TARGET_FREE、TARGET_FREE、MOTION_TARGET_FREE 各有自己的普通 Immune 输入；并非它们一定要成为新 Capability，而是不能因为别的限制带同类结果就把整个提供者停用。具体模板实际绑定及运行条件未另查。
- 固定镜像 `nightmare` 的 abnormalCombos=[E_NUM]，但 `morphs_s_2[nightmare]` 另显式查询 `NIGHTMARE` 组合免疫；与当前 metadata 中 NIGHTMARE=3、E_NUM=4 及 [PRTS 异常效果](https://prts.wiki/w/异常效果)（参照 CN 2.8.01）结合，旧名显然不能直接代替当前有效组合身份。未另取实际 nightmare Holder，不宣称已确认该镜像字段的底层数值或实机执行。

## 复跑

从仓库根目录执行，输出可改为 /tmp 路径；客户端、镜像应与本批源指纹一致：

```sh
batch=docs/research/evidence/core-abnormal-audit-20261209
game="$HOME/.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights"
python -B "$batch/extract_enums.py" "$game" /tmp/abnormal-enums.json
python -B "$batch/extract_specter.py" /tmp/abnormal-specter.json
python -B "$batch/extract_config.py" /tmp/abnormal-config.json
```

Specter 摘录只扫描共享 skills Bundle 中选中的技能根层级，复用已归档的 Targeting 配置树读取器；不追查 UI、渲染、其他角色或归零实现细节。
