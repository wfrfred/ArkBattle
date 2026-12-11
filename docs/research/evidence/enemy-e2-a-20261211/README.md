# E2 A 经典悬赏敌实际绑定（2026-12-11）

范围：act3autochess V3_1_1，题定 8 家族／8 ID，大鲍勃至泥岩。固定镜像 revision 9a71210244df6a1db918b9637a43418c4727a5fd。全表、客户端和热更均为只读静态来源，并非实机观测。

- [tables.json](tables.json)：8 个图鉴、所有 DB 候选等级、V3_1_1 对应 8 枚悬赏效果与实际说明、60 个非教学顶层 level JSON 的完整扫描指纹及命中。均仅活动悬赏引用，下场作战动态添加；未出现固定 level DBRef、出怪覆写或选用等级，不能把原表默认属性冒充卫戍真实面板。下场额外敌的实际运行时等级及场间倍率未闭合。无由这些敌直接派生的新 Unit；泥岩的条件目标留声机未见 trap_014_tower 配置，不是召唤。
- [config.json](config.json)：当前 hot manifest **26-11-27-15-08-30-14016618** 选五个 base 敌包、热更缓存中的同名 projectile 和新版 Holder **cb7c54**；由实际敌根查找 7 个 projectileKey，精确 file + PathID 解析 MonoScript，188 敌组件及24弹道组件、解码失败0、未解析脚本0。物理范围组件也保留；视觉专用组件未保存。Holder 22 模板为字段字符串交叉引用及递归闭包，某些同名 buffKey 也可能命中未使用模板（如 W 的 cqbw_t_1 是 buffKey，但实际 templateKey 是 switch_mode_restart_fsm），不能仅因被摘录就认定执行。 [event-names.json](event-names.json) 为固定镜像同名模板的事件名交叉核对。
- **类型筛选的三段动态盾**：鼠王 PassiveBuffAbility 9033263578420503865 安装 mousek_shield[a,b,c] 三独立层，前两层 Holder270、末层271，均 MAGICAL / dynamic=true；末盾归零切 mode1 才撤 DEF+3000。泥岩 PassiveBuffAbility 3170722441417348749 与 RefreshShield AnimatedActionToTargetAbility -6580730284093647219 均经 Holder173 先结束旧三份再建三份，前两 Holder175、末份174 均 MAGICAL 动态盾，末份归零撤 MaxHP/ASPD 属性 Buff。是既有 Case86/109 同类 #14，逐层、本笔残值和末层后继现有标准 barrier 生命周期可组合，不新立盾域。
- **弑君者真实 BLOCK_FREE**：-9148723253252606236 ActiveBuffAbility flags=[3]，-5489531179543054620 ActionToOwner 的 BlinkNode 距离分支。已知 #9 子身份，区分于普通 Bind 或不可攻击。
- [blink-methods.json](blink-methods.json)、[blink-fragments.json](blink-fragments.json)、[blink-type.json](blink-type.json)：仅为判断闪现终点计算和是否显式解除阻挡而取证。#103896 BlinkNode.Execute 0x18126c374..c3bd 读取默认距离黑板（配置 dist=1.5、distanceCustomKey=null；所有特化分支 false），0x18126c59a 调 #78707 Enemy.Blink(float,...), skipDisappearCheckpoint=false。#78707 0x180ae4940 调 DirectionCursor.PredictFuturePosition，随后 0x180ae4987 取目标格、0x180ae49a1 检查 Map.CheckPassable；合法且有阻挡时 0x180ae49de 调 ReleaseBlock。预测分支有 checkpoint 数、_CheckNextCpShouldNotSkip、_PeekNextCursor、Vector2.Lerp 和 GetPredictFuturePositionWithoutCheckpoints，不是仅以屏幕朝向取点。未核穷尽所有特殊 checkpoint 与演出期间状态/免伤时序；静态路径不证明线上 XLua 未替换。不同于 Case109 的仍在场位置变更保持已有牵制的 #12。
- 社区普通机制交叉参考：[庞贝](https://prts.wiki/w/“庞贝”)、[碎骨](https://prts.wiki/w/碎骨)、[百夫长](https://prts.wiki/w/萨卡兹百夫长)、[弑君者](https://prts.wiki/w/弑君者(敌方))、[W](https://prts.wiki/w/W(敌方))、[鼠王](https://prts.wiki/w/“鼠王”)、[泥岩](https://prts.wiki/w/泥岩(敌方))、[本模式悬赏效果](https://prts.wiki/w/卫戍协议·规程/PRTS盟约记录/机变阶段)。其他关卡属性、旧机制描述不作本模式直接证据。

## 复取
从仓库根目录运行。游戏版本更换先核 manifest、指纹、选取对象，不直接沿用旧地址/ID。

    python docs/research/evidence/enemy-e2-a-20261211/extract.py --out /tmp/e2-a-replay
    for f in tables.json config.json event-names.json; do cmp "/tmp/e2-a-replay/$f" "docs/research/evidence/enemy-e2-a-20261211/$f"; done
    skill=.agents/skills/arkbattle-native-research
    game='/home/wfrfred/.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights'
    export PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId"
    export PYTHONDONTWRITEBYTECODE=1
    python "$skill/scripts/native.py" --game "$game" --out /tmp/e2a-blink-type.json type Torappu.Battle.Action.Nodes/BlinkNode
    python "$skill/scripts/native.py" --game "$game" --out /tmp/e2a-blink-methods.json disasm 103896 78707
    for va in 0x18126c2e7 0x180ae48af 0x1808e9610 0x1808e967a 0x1808e9871; do
        python "$skill/scripts/native.py" --game "$game" --out "/tmp/e2a-blink-$va.json" disasm-at "$va"
    done
    python "$skill/scripts/archive.py" --batch docs/research/evidence/enemy-e2-a-20261211

原生摘录使用已缓存解包的 capstone 5.0.7；DLL/metadata 指纹随 native 记录保存。blink-fragments 为上述原始 result 数组，不另写入无关辅助分支。未运行项目构建、测试或官方客户端。
