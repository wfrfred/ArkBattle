# 无畏者模组与耀阳的静态证据

[Case 61](../../cases/61-dreadnought-block-and-sword.md) 解释战术结果。本批核对 2026-12-11 安装的 Windows 客户端，DLL `814b3bc4…`，metadata `b441c2bc…`。镜像原表另固定在 `9a71210244df6a1db918b9637a43418c4727a5fd`。未运行游戏、回放或 XLua。

- [bindings.json](bindings.json) 记录 charpack、skills、equips、TOKEN 和 MonoScript 包的哈希，所选 GameObject 层级、脚本 ID、组件原始哈希与影响判定的字段；`parts` 保留四件装备各阶干员／TOKEN 资源键。普通与缓存 skills 的 SHA-256 一致。Holder 摘录采用基础包 `buff_template_holder.53b453.ab`，按模板键选择，保留事件号、节点参数和事件优先级。基础包 `buff_template_holder.53b453.ab`（SHA-256 `68898e5ca657dffd4e9585c51688fd07aa5526d3dfed426a4f64cb1c1cb1251d`）与缓存 `buff_template_holder.cb7c54.ab` 所对照的 18 项模板事件内容和优先级一致；配置投影省略外观和其他无关 Buff 字段。
- [native.json](native.json) 的 `methods` 按当前 metadata 索引，提供方法名、虚槽、决定分支的指令、地址与字节。DRE-X 的 `+0xad0` 对应虚槽 153，`#78087/#78617` 为 Character/Enemy 的取值器。剑的 `#98174/#78205` 记录当前主人、Card 回退与零值分支。选格 `#77457` 分发表 11 对应 RVA `0xaa5e89`，有角色的候选先移除，查询实体后才走方向候补。S2 提前退出的链由 `#78284/#79969/#68190`、`#66877/#66889/#66645`、`#99825/#99851` 与对应 ON_FINISH 程序联合推导。
- 原表可复查 `excel/character_table.json` 的两个 charId 与 `token_10019_nearl2_sword`、`excel/skill_table.json` 的 `sktok_nearl2_3`、`excel/battle_equip_table.json` 的四个装备 ID，以及 `battle/buff_template_data.json` 的同名模板。选格的公开排序与剑的伤害来源分别参见 [PRTS 耀骑士临光](https://prts.wiki/w/耀骑士临光#技能) 与 [PRTS 耀阳](https://prts.wiki/w/耀阳)。部署接力及零位原件见[接力调查](../nearl-deployment-combo-20261122/README.md)及[开场部署位](../stronghold-opening-nearl-slot-20261122/README.md)。

从仓库根目录复查，`game` 为本机同版本客户端路径。`replay.py` 可复查方法和包指纹；指令跨 .pdata 片段时可用 `disasm-at` 读取记录的续段。原始对象可依 bindings 的文件和 PathID 单独复取。

```sh
skill=.agents/skills/arkbattle-native-research/scripts
batch=docs/research/evidence/dreadnought-block-and-sword-20261211
UV_CACHE_DIR="$PWD/.cache/uv" uv run --locked "$skill/replay.py" "$batch" --game "$game" --out /tmp/dreadnought-replay
python "$skill/assets.py" "$game/Arknights_Data/StreamingAssets/AB/Windows/battle/prefabs/[uc]equips.77da25.ab" --file CAB-7e3af38637f0d056d61e3e709179a7d1 --object 7178230382538225149 --out /tmp/dreadnought-token-x
python "$skill/config.py" assets/arknights-game-data/zh_CN/gamedata/battle/buff_template_data.json --out /tmp/dreadnought-x.json select /nearl2_e_dmg
UV_CACHE_DIR="$PWD/.cache/uv" uv run --locked "$skill/native.py" --game "$game" --out /tmp/dreadnought-borrow.json disasm-at 0x1810a34a3
```
