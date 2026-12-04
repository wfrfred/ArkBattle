# 镜匠 S2 转伤基数与天赋恢复类型

核对日期 2026-12-04。此处仅为 EP-03 的内容端取证，不修改产品，不运行完整客户端或实机逐帧实验，不核对活跃 XLua。普通 native 结论限定所列路径。

- [content.json](content.json)：安装资源的 char_4169_caledo 天赋 1 和 skchr_caledo_2 Buff 组件，及实际引用的两个 Holder 程序。已重取当前哈希后缀 Bundle，而非沿用旧地址。当前 caledo_s_2[damage_convert] 5928、caledo_t_1 5932；Holder CAB 文件／PathID、对象字节哈希及 Bundle 哈希均保存。组件按实际 GameObject 层级和 buffKey/templateKey 绑定选择，并保存脚本外部引用。
- 黑板数值见本轮 [tables.json](tables.json)：本地镜像固定提交 9a71210244df6a1db918b9637a43418c4727a5fd（2026-12-02, CN Client:2.8.01, Data:26-11-27），以 git show 读取选择范围及原字节 SHA256；当前项目固定 submodule HEAD 17759cc8 缺少 Caleido，但该历史对象及当前镜像提交可读，无须改变 checkout。当前镜像角色／技能数值亦与 [11-16 已归档的固定镜像 Caleido 表](../anger-20261116/content.json) 一致；不将镜像表冒充本次安装版本文件实测。两个本次实际 Holder 程序与旧 Holder 所归档节选事件节点逐项一致。
- [damage-native.json](damage-native.json)：FilterDamageModifer、DamageScale、IsTargetInEPBreakRecovery、Modifier.value 读写、Entity 与 BuffContainer 的普通伤判入口、恢复 getter、动作列表派发。DLL 814b3bc4…660c81、metadata b441c2bc…b0084；版本 29。Entity.OnTakeDamage 跳表间区间并非全部可解码，本次使用跳表前已确认的取消、SP 派发和 Buff 接收路径，不对全部 GameMode 尾处理作结论。
- [damage-values.json](damage-values.json)：当前 DamageScale 默认黑板键 damage_resistance、单减倍率的 FP 输入常量 1.0，注明使用位置和来源。
- [actions-native.json](actions-native.json)：补闭 Buff.OnTakeDamage 写回 Modifier、执行条件。
- ApplyElementDamageBasedOnDamageValue、实体接收和 HP 最终提交复用 [EP 接收专题](../caledo-ep-admission-20261204/README.md)；控制器恢复类型及事件69/70见 [EPController 专题](../caledo-ep-controller-20261204/README.md)。当前绑定与控制器状态／普通接收路径组合的战术解释集中在 Case25。

## 复跑

从仓库根目录。本机客户端路径按实际安装位置传入。只重取已选范围；replay.py 核对输入指纹并复查登记选择器，不恢复专用解码。

    export UV_CACHE_DIR="$PWD/.cache/uv"
    game='/home/wfrfred/.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights'
    skill=.agents/skills/arkbattle-native-research
    batch=docs/research/evidence/caledo-s2-damage-talent-20261204
    work=.cache/native-research/caledo-damage/replay
    mkdir -p "$work"
    python3 "$batch/extract_content.py" --game "$game" --out "$work/content.json"
    python3 "$batch/extract_tables.py" --out "$work/tables.json"
    python3 "$batch/extract_values.py" --game "$game" --out "$work/damage-values.json"
    uv run --offline --locked docs/research/evidence/facing-semantics-20261113/extract.py --game "$game" --out "$work/damage-native.json" --body-index 100394 --body-index 102696 --body-index 68246 --body-index 103090 --body-index 73027 --body-index 73028 --body Torappu.Battle.Entity.get_isInEpBreakRecovery --body Torappu.Battle.Entity.get_epController --body Torappu.Battle.Buff/BuffContainer.OnTakeDamage --body Torappu.Battle.Action.ActionUtil.RunActions --owner Torappu.Battle.Action.Nodes/IsTargetInEPBreakRecovery --owner Torappu.Battle.Action.Nodes/DamageScale --owner Torappu.Battle.Modifier
    uv run --offline --locked docs/research/evidence/facing-semantics-20261113/extract.py --game "$game" --out "$work/actions-native.json" --body Torappu.Battle.Buff.OnTakeDamage --body Torappu.Battle.Action.ActionUtil.CheckExecute --body Torappu.Battle.Action.ActionNode.get_executeCondition
    python3 "$skill/scripts/archive.py" --batch "$batch"
    uv run --offline --locked "$skill/scripts/replay.py" "$batch" --game "$game" --out "$work/replay"

本轮已复跑：三个配置摘录 content/tables/damage-values 逐字节一致；replay 输出 14 methods、0 unavailable selectors，并重索引三份安装 Bundle。replay 只验证其已登记选择器能够在相同指纹下重取，不将 PE 跳表填充误判为完整业务控制流。
