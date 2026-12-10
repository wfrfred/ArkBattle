# 战术家援军关系、伤害附带侵蚀与流形复制

本批只记录会改变施加者、数值来源、受益者或实例是否重建的分支。原表镜像为 `9a71210244df6a1db918b9637a43418c4727a5fd`。Windows 客户端 DLL SHA-256 为 `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`，metadata SHA-256 为 `b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`。结论限所选普通作战配置及静态 native 路径。未运行游戏、未验证内存中的 XLua 实际分派。

- [配置摘录](tables.json) 保留战斗模板的事件顺序、决定结果的节点参数和召唤物位置。根路径为镜像 `zh_CN/gamedata/`。用 `config.py` 在相应原表按模板名、角色 ID 查询可见完整行。原表 `buff_table.json` 位于 gamedata 根目录。
- [实际绑定](bindings.json) 按 Bundle 文件名、SerializedFile、PathID、层级、脚本外部指针记录。条件、选区、技能装配和黑板字段为定向摘录。原始角色、模组、技能、召唤物 Bundle 及解析 MonoScript 的资源包指纹一并保存。可用 `assets.py <bundle> --file <file> --object <pathId> --out <tmp>` 重新取得对象字节。节点字段按 Bundle 自身 type tree 解码。
- [客户端方法与普通路径](native.json) 保存决定取值、比例、已有召唤物刷新和偷取写回的 PE 代码段；`result[].address` 包含入口及独立尾段。按下列命令复跑入口，再以 `native.py ... disasm-at <address>` 重跑所列尾段。省略未影响判定的后继、构造器、渲染和热更代理。个别数值／偏移的含义以绑定和调用签名交叉核对。
- 数值语义与适用边界见 [Case 55](../../cases/55-tactician-support-and-copy.md)。社区对照为[伺夜](https://prts.wiki/index.php?oldid=446408)、[可露希尔](https://prts.wiki/index.php?oldid=446502)、[缪尔赛思](https://prts.wiki/index.php?oldid=457319)、[流形](https://prts.wiki/index.php?oldid=406214) 与[地块筛选](https://prts.wiki/index.php?oldid=415961)。

```sh
skill=.agents/skills/arkbattle-native-research/scripts
uv run --locked "$skill/native.py" --game "$game" --out /tmp/tactician-methods.json disasm 100496 100173 100174 100175 94445 97002
python "$skill/config.py" assets/arknights-game-data/zh_CN/gamedata/battle/buff_template_data.json --out /tmp/tactician-copy.json select '/mlyss_wtrman_s_begin/eventToActions/ON_ENTITY_WILL_OVERLAP'
python "$skill/archive.py" --batch docs/research/evidence/tactician-support-and-copy-20261211
```
