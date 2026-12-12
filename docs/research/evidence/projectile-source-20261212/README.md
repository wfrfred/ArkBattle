# 弹道发射者、普通来源与同步死亡归属

2026-12-12 国服 Windows 客户端普通静态路径。核查 [Case 72](../../cases/72-primguard-transport-and-retaliation.md) 的 S2 回退目标与 [Case 84](../../cases/84-artilleryman-w-mines-and-attached-bombs.md) 的缓存弹。方法位置及 SHA-256 见各份 JSON，未运行客户端或验证线上 XLua。

## D12 直接致死与弹道发射者

[静态摘录](projectile-death.json)只涵盖同一枚 D12 的命中动作同步击杀普通 Enemy、未由重生或其他程序接管、W 在捕获时仍有效的路径。D12 的 useCachedAtkOnly=true、transferSource=false 与 X 的 PROJECTILE_SOURCE 判断见 [Case 84](../../cases/84-artilleryman-w-mines-and-attached-bombs.md)。

1. #73497 在附件后于 0x18096261d 调 #73505。后者在同一层先登记弹体，再把 Projectile.get_source 的结果写入 Context.source（0x180963e5e、e72、e82）。0x180963f4a 同步运行命中动作，0x180963f57 才释放本层。#104172 经 #67203 分别取 source 和 projectile 快照，#104171 调 Execute（slot 6）。
2. #100264 以快照 source 调 slot 9 的 #100275，后者传入 _transferSource。#80570 先允许有效发射者执行 OnCalculateCachedProjectileDamage（0x180b6cd69），false 分支仅清空局部 rbp（0x180b6cd86..95），以此值调用公式和构造 Modifier（0x180b6cdbc..c2、0x180b6ce2a..33）。#73051 → #73048 写入 Modifier.source。#100264 在 0x181154854 调 Entity.ApplyModifier。普通接收过程中嵌套 Buff 会在自己的层上设 source，退出后恢复（#66755、#67204、#67206、#67240）。
3. #68202 → slot 124 #68220 → #67970，仍以 noSource=false 走 #68162 → slot 121 #78740 → #79984 → #68187。普通 HP 归零选择 reason=2，经 #78743 → #68170 → slot 123 #78789 → #79969 → #68190。在 0x18073c4a9..c4c9 读取 Context.m_source 栈顶并保存至 rsi，0x18073c70d..727 通知该来源 OnTargetKilled，0x18073c762..76a 把同一值交给受害者 OnOwnerFinish。
4. 所以此例 Modifier.source 为空，死亡来源与有效发射者均为 W。没有据此约束嵌套动作另发的伤害、身份已失效或 XLua 覆写后的结果。

## 嵌套反伤期间的弹道

[嵌套调用与跳表](nested-projectile.json)记录另一条按格执行的弹道入口 #73506，和 #73505 一样连续写入弹道及来源。#66755 通过 #67204 → #67206 复制当前上下文。0x18070983a..8b7 将快照中的弹道放入新层，Buff 以自身来源替换本层 source，保留弹道。#67203 在 0x180709308..328 将当前弹道写到快照 +0xb8。同步动作返回时 #67240 退栈。后续独立计时触发另查当时的上下文。

[反击与阵营判断](fallback.json)中 #102085 在 0x1811f0703 先读配置指定的普通来源。为空且配置允许回退时，0x1811f073a..742 传 8。#98446 的跳表第 8 号分支到 0x18109d85d，无弹道返回空，存在时经 0x18109d8aa 取 Projectile.source。#102823 比较双方阵营前先排除空对象。#103066 按各自配置取两端身份做相等比较。对应动作见[塔露拉的管理项](../b3-primal-guard-20261211/holder.json)和 [W 的模组](../b4-artilleryman-20261211/holder.json)。

## 同一份盾反伤的对照

[主线关卡、敌人属性、被动与 Holder](rkbomb-config.json)记录 `level_main_16-10` 的首个出场动作、敌人 10126 等级 0 的 Shield.value、默认形态被动 -8155059271751019763 及实际绑定 3083。反伤要求原攻击者通过验证，检查其禁选与无敌，未按近远程分流。塔露拉默认普攻见[组件 -7657627048170724713](../b3-primal-guard-20261211/prefabs.json)，足迹与 S2 的动作也同原批逐项核对。

[反伤调用](rkbomb-native.json)中 #64533 在 0x18060a426..45d 以能力所有者为 Buff 来源，#66613 保存，#66564 取回。#100347 以入站 Modifier.source 为受者，0x18116130c 进入固定值路径，0x181161518 读黑板，0x181161520 检查 hasSource。此处为 false，转至 0x18116133b，继承原 applyWay，调 #80569 产生普通来源为空的法伤，再于 0x1811614b5 同步调 ApplyModifier。当前动作的 source 仍是虫。即使外层没有任何弹道，该身份仍存在。若外层是有源普通攻击弹道，弹道的发射者则为攻击者。该对照只涵盖盾生效且原攻击者、虫和所述弹道均有效的对应分支。

## 复查

从仓库根目录运行，`game` 指向同指纹客户端。原生方法按 index 查 `native.py disasm`，续段按 address 查 `disasm-at`。方法哈希覆盖选取指令前的完整区间。第 8 号表项按 `read 0x18109d9a4 --format '<I'` 取得 RVA 0x109d85d。本批的三个热更新包位于 PersistentData/Bundles，通用 archive.py 为它们生成的 gameRelativePath 多拼了一层 StreamingAssets 路径。资源复查请用下列提取脚本，它按清单优先读取热更新包，缺失时取 StreamingAssets/AB/Windows；校验依据为原始 path 和 SHA-256。

```sh
batch=docs/research/evidence/projectile-source-20261212
scripts=.agents/skills/arkbattle-native-research/scripts
uv run --locked "$scripts/native.py" --game "$game" --out .cache/10-source/trigger.json disasm 102085 102823 103066
uv run --no-project --with capstone==5.0.7 python -B "$batch/extract-rkbomb.py" --game "$game" --out .cache/10-source/recheck
python -B "$scripts/archive.py" --batch "$batch"
```
