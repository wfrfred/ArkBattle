# 普通 BlockDamage 的最终 HP 类型准入与数值边界

2026-12-12。客户端 DLL `814b3bc4…`、metadata `b441c2bc…`（完整指纹见 [计算及盾池原件](math-and-pool.json)）。本次仅定向补取此前已记录的普通 BlockDamage 主体所调用的 helper，以区分零／负数值、额度与次数的工作机制；没有运行客户端或验证 XLua，不改变项目既定工作值协议。

## 已核实的普通静态分支

原始主体参考 [2026-12-11 BlockDamage #100379](../enemy-e1-b-20261211/e1b-native-extra.json)，尤其分片 `0x18116dced` 和 `0x18116ded3`。

| 决策 | 当前 fallback 与锚点 |
| --- | --- |
| 先验资格 | `0x18116dcf7..dd26` 先查 Modifier.isCancelled #73003，再查 isDamage #73005；后者按 HP 及非 NONE/HEAL DamageType 判断，不专门查攻击分类。 |
| 最终类型准入 | `0x18116dd2c..dd69` 仅开启 _filterDamageType 时取当前 Modifier.damageType 并调用 IndexBelongToBinaryMask #229797；其 `0x186a85f90..fa4` 检查 `(mask & (1 << type)) == (1 << type)`。false 则不读 mask 作限制。后续另有独立 _filterApplyWay 分支，实际本轮额度盾及所核计次盾均关闭。 |
| 数值为零 | [Case38 2026-12-10 的 get_isCancelled 原件](../p1g-damage-permissions-20261210/native.json) 已明确 #73003 的 `0x180954e96..eee`：deltaType=NONE，或 MathUtil.IsZero(value) 为真。本轮 #228608 `0x186a436db..43734` 取 TSMath.Abs(value) 并按 FP.op_LessThan #228748 比较 MathUtil 静态首项 ε，非值等号；#228701 `0x186a451ca..1ce` 将 FP 静态 +0x78 放入该项，见[既有 FP.EN5 = One/100000 证据](../fighter-20261211/README.md)。因此正常无热补分支精确 0 会被 BlockDamage 拒绝，也支持极小绝对量门槛。与 [12-06 闪避补核](../evade-zero-20261206/README.md) 对“未取消零工作值”的原生概括冲突，不以本次静态观察改变项目的零工作值／取消分离政策。|
| 取消权限 | `0x18116de37` / `0x18116de6c` 先检查 BLOCKED(3) 或 BLOCKED_WITH_DAMAGE_NUMBER(4) 被忽略的权限；失败早于扣池。两原因各成功后于 `0x18116e17d` / `0x18116e228` 通知 OnBlockDamage。显示数值不是本轮实际盾的另一个准入维度。 |
| 额度计算 | `0x18116de92..deec` 取 max(0, value)。dynamic/fixed 开启时 `0x18116df99` 取 min(非负工作量, 配置额度)， `0x18116e00f` 调用 _AssignDynamicVar #100380；`0x18116e56e..e5b9` 在 allowNegative=false 时以旧池减此次吸收，allowNegative=true 才以旧池减原 value。对本轮非负动态额度，先筛选再扣额。 |
| 次数抵挡 | dynamic/fixed 都关闭时直接到 `0x18116e014`，不持有次数库存；公共 damage_block_once 的模板成功即 Finish；各内容的私有次数程序可自行在成功后加计数。不是 BlockDamage 节点自带统一的标准计次盾机制。 |
| 剩余工作量 | `0x18116e030..e09b` 计算旧 value − 本次吸收，再用 MathUtil.LE #228597 定义（`0x186a439e4..43a01`，即 a < b+ε）判足量。足量 Cancel；不足经 #73028 setter 改工作值，受 flag16 限制。即 FIXED 仍可消费额度；实际小额容差见前项，不以 FP 位级重写项目运算。 |
| 负工作值边界 | isCancelled getter 没有单独的 value<0 门，isDamage 不查符号；非近零负数若人为到达且仍符合 HP Damage 分类，主体吸收量 max(0,value)=0（假定配置池非负），剩余负值走足量分支。**未找到本轮真实消费者收到这种入站负工作值**，不把特殊构造的符号行为当作正常 HP 请求事实，也不取消 ArkBattle 正工作值门。 |
| 后继与多池 | 类型拒绝、已取消、禁止对应抵挡原因的路径不动池且返回失败；部分抵挡保留减后值供其余接收，足量取消后其他普通 BlockDamage 拒绝。模板可在耗尽时结束，也可继续维持零池；效果实例、补充、衰减、同键竞争、不同键次序及耗尽后继仍由各真实配置决定。普通 HP 伤害不因是环境或 ADDITION 自动排除，EP、skip 事件的 LOSS 不走该节点；额外效果与成功结算钩子各有自身条件，不能假设取消主伤就撤销全部附件。 |

## 组身份及配置复核（沿既有证据，不重复取资源）

- 夜莺 shield_magic #301、冻河 tocka_s1[shield] #6485、烛煌 blaze2_t_2[reborn_state] #5057 均开启类型筛选；前者 MAGICAL，后二者 ANY_ATTACK_EXCEPT_ELEMENT（物理、法术、真实）。砾 shield_atten #300 为 filter=false、mask=NONE、dynamic=true，见[旧实际绑定 Holder](../resource-mechanisms-20261114/damage/holder-scan.json)，不是类型限定消费者。碎铳之簧、鼠王、敌泥岩为法术额度盾，自在为物法额度盾，见 Case109/110；鼠王与后两者三份独立池及最末耗尽后的内容程序不可误合并为单次盾。
- 莱茵高级成员的私有 `lysdb[damage_block_once]` 绑定 `enemy_lysdb[damage_block_fixed]` #6907，disableOverride=true，先尝试物伤、失败再试术伤，成功才加计数至一。见 [E5-B 配置](../enemy-e5-b-20261211/config.json)。再生复生授邻敌的 `enemy_acpupp[aura][interval]` #4356 则是独有 DEFAULT group、disableOverride=false、不分来源，成功加计数至五，见 [E1-A Holder](../enemy-e1-a-20261211/holder.json)。两者不是公共 `damage_block_once` key；该公共 key 真实绑定 halo_s_1 / nian_t_2，不含类型筛选，见 [Case38 §15](../../cases/38-damage-classification-and-permissions.md#15-标准伤判竞争组快扫2026-12-09)。不因共用 BlockDamage 节点而推导组身份统一；次数库存、覆盖及后继遵从具体内容。
- 9020 的 `actrpc_t_1` #4468 mask=PHYSICAL_AND_MAGICAL 但 filter=false，当前 fallback 不按物法限制。9010 本体及茶器 PropLike 是最终提交端每次负向 delta 实扣 1，非抵挡取消；异质裂兽·α的条件物盾需要矿工来源标记，本模式未见该来源。均沿既有 Case109/114。

## 按相同指纹复查

```sh
skill=.agents/skills/arkbattle-native-research
game='/home/wfrfred/.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights'
UV_CACHE_DIR="$PWD/.cache/uv" uv run --locked --offline "$skill/scripts/native.py" --game "$game" \
  --out .cache/native-research/protection-type-admission-replay.json disasm \
  228608 228597 228795 228796 228733 73027 73028 100380 229797 228811 228748 228701
```

可使用 `replay.py` 复查登记方法；实际本机离线缓存的原生脚本依赖包通过已有 capstone 5.0.7 解档目录加载，未引入新工具或依赖。
