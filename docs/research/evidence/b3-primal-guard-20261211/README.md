# 本源近卫的放逐、伤害来源、标准庇护与攻击

国服 2026-12-11 静态调查，普通战斗。综合结论见 [Case 72](../../cases/72-primguard-transport-and-retaliation.md)。原生选择依据为放逐是否施力、反击是否单独读取发射者、衰减庇护是否保持同一实例、元素损伤取接收值还是实际扣血。

- [固定原表](tables.json)按两名干员、六技能十阶、双天赋、范围、实际模组及专属召唤物引用选取，记录各源原始字节哈希。镜像修订为 9a71210244df6a1db918b9637a43418c4727a5fd。模组检索含角色登记、装备主键和战斗表。
- [Prefab 组件](prefabs.json)含角色、技能和相关实际弹道的 CAB、PathID、原始哈希、脚本引用与字段。[二维碰撞体](colliders.json)另外记录实际 Collider2D 类号、半径/尺寸和偏移。[Holder](holder.json)记录选中模板在实际对象中的下标、事件、动作和派生 descriptor。PRTS 的文字只用于公开玩法交叉验证。
- [克莱门莎动画](char_4231_clemnt-animation.json)与[塔露拉动画](char_4247_oxi-animation.json)记录各自 chararts 文件、mapper 实际两面引用、材质动画键及 Skeleton TextAsset 的哈希、帧／事件；30 FPS。各技能实际采用的能力动画键见 Prefab，图形层额外动画不充当伤害释放。
- [原生普通分支](native.json)仅保留影响结论的方法指纹、比较与调用。DLL 814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81，metadata b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084。#100989 0x18119dde4..de0a 落后资格→弹道坐标→SetPosition；#102085 0x1811f0703..075c 输入及后备→UseAutoSkillToTarget；#93445 0x180f8596d 无有效输入时查后备名单；#97478 0x1810724b4..257d 按 UID 更新现存 Buff 优先值；#100496 0x18116ad23..afa2 查取消、正值、掩码，value 乘比例再用元素公式。本批未执行游戏或验证 XLua。8 个方法与 7 个资源包自动回放无缺项；native.json 中另三处普通续段以 disasm-at 按 address 重取，全部 11 个所记字节范围另行与 DLL 对照 SHA-256 一致。

复核时以 game 指向上述指纹的客户端，从仓库根执行。动画、碰撞体可按文件与 PathID 用 assets.py 重新定位；碰撞体字段用同一 TypeTree 解码。标准 Holder/Prefab 校验复用既有脚本，回放原生方法和块时另立输出目录。表投影从所记相对路径、修订和主键复取。

```sh
batch=docs/research/evidence/b3-primal-guard-20261211
work=/tmp/b3-primguard-replay
mkdir -p "$work"
sed -e 's@^ROOT = .*@ROOT = Path.cwd()@' -e "s@^BATCH = .*@BATCH = ROOT / '$batch'@" -e 's/flametail-prefabs.json/prefabs.json/' -e 's/flametail-holder.json/holder.json/' docs/research/evidence/pioneer-context-20261211/replay-flametail-config.py > "$work/verify.py"
python -B "$work/verify.py" --game "$game" --out "$work/config.json"
skill=.agents/skills/arkbattle-native-research/scripts
python -B "$skill/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/replay.py" "$batch" --game "$game" --out "$work/native"
```
