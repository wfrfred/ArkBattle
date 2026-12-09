# 固定伤害抵减与来源法术输出倍率

2026-12-10，补核 [Case38 §15](../../cases/38-damage-classification-and-permissions.md#15-标准伤判竞争组快扫2026-12-09)。仍为固定镜像与当前客户端普通静态 fallback，不运行游戏或核实有效 XLua。DLL SHA256 `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`，metadata v29 SHA256 `b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`。[原生选取](native.json)、后继 `.asm` 和[配置原件](config.json)保留必要分支及精确指纹，不重新扫全表。

| 选择 | 已直接确认 |
| --- | --- |
| `DamageFixedValueResistance.Execute #100408`，`0x18117256a..5d4` | 先排除 get_isCancelled，再要求 get_isDamage，再按当前 damageType mask 检查。没有额外来源、攻击类别或方式判据。 |
| `0x1811725e9..6a3` | 将节点 `_fixedValue`（float）转为 FP 作黑板读取回退值；读取的带符号值 b 加到当前工作量 v，计算 `max(0,v+b)` 并调用 set_value，未调用 Cancel；不是扣除盾池或使用公式最低保底。表达抵减量 d≥0 时对应 b=−d。 |
| `Modifier.get_isDamage #73005` (`0x18095515a..1a8`) | DamageType 非 NONE/HEAL 且 targetType=HP；配置四个具体 mask 中 ELEMENT 是 HP 元素伤害而非 EP。|
| `Modifier.set_value #73028` (`0x1809568bf..8d4`) | 先检查共享 flag16(0x10000)，有则直接返回、不改值；否则写值。该节点没有解锁、绕过或消耗固定数值权限。 |
| `DamageScale.Execute #100394`，后继 `0x18117374e..7b8`,`0x1811738f5..a3a` | 排除取消 HP Damage（而非泛指所有资源的取消），随后按启用的类型等筛选；本次两配置均不启用 one-minus、stack、applyWay/key 条件，调用 set_value 写 `v×s`，s 由黑板读取（默认浮点 1.0，地址0x1871b7be0）。同样尊重 flag16。 |
| `Modifier.get_isCancelled #73003` (`0x180954e96..eee`) | deltaType=0 直接 true，否则将 value 传给 MathUtil.IsZero。固定抵减的钳位并没有直接设置取消原因；这个零值判定调用是与项目已定零值政策不同的静态观察，不据此修改项目既定协议。 |

竞争组与 priorityBBKeys 沿用[前一批](../core-standard-groups-20261209/README.md)及 [Case01](../../cases/01-buff-installation-and-parent-scope.md)。自动优先级按黑板值绝对值，项目可用非负抵减量作优先级。固定减伤的具体实际提供者及其黑板赋值仍未闭合，不能从 DB 描述凭空推出某角色的值或把未知正数加量看成减伤；`_fixedValue=0` 为回退值而非实际效果的必然数值。

两份实际输出配置皆默认事件优先级，竞争键一致且在受益者本人生成 Buff：`yukari_s_2 → damage_scale[out_mag]` 只匹配 MAGICAL；`yato2_e_003_t_2[magic_damage_up][trigger] → yato2_e_003_t_2[magic_damage_up]` 在 DamageScale 前另加 FilterDamageModifer（MAGICAL、来源 BUFF_OWNER、排除取消；未按 AttackType、ApplyWay、shared flag、source id 过滤）。后者显式 `_customKey=damage_scale`，前者使用默认倍率键。FilterDamageModifer #102696 的普通完整分支复用同指纹[既有取证](../caledo-s2-damage-talent-20261204/damage-native.json)：`0x181217332` isDamage，`0x181217360`取消，`0x18121742c..439` 类型，`0x1812174a1..50a`来源及解析的目标比较。两者位于 ON_OUTPUT_DAMAGE（来源事件11），即普通原生目标前置事件5后、接收事件6/10前，路径见本案§11。共享组先决定启用者，资格在启用者自己的程序中处理，不应因胜出者不匹配本笔而遍历候补补选。

项目边界：固定抵减使用现有 `hp.decrease.receiving` 的标准保护机制，非负量、按四个独立类别竞争、只有 NORMAL 工作值改变、clamp 至零；LOSS/Adjustment/EP 排除是既定项目参与资格（原生普通节点没有 nature 字段，既有跳过普通伤判的 LOSS 绑定见 [LOSS 调查](../hp-loss-hook-interactions-20261113/output/README.md)）。源输出倍率归 `hp.damage.output`，最终伤害类型 ARTS、共享独立 DEFAULT 组。现有源宿主派发已提供本人来源约束；Calculate 阶段没有接收取消状态，不能为模拟原生前置取消新增阶段，或提前声称两原生模板对所有特殊入口等效。若实际内容出现超出现有约束的谓词，留在内容定义而非为两模板添加全域参数。接续项目既定 Calculate/Apply 时序、零值与取消的独立政策。

## 复查

```sh
skill=.agents/skills/arkbattle-native-research
game="$HOME/.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights"
batch=docs/research/evidence/p1g-damage-permissions-20261210
export UV_CACHE_DIR="$PWD/.cache/uv"
uv run --locked "$skill/scripts/replay.py" "$batch" --game "$game" --out /tmp/p1g-damage-replay
```

uv 缓存不可用时可直接用同脚本及 Python/Capstone 5.0.7。配置来自镜像提交 `9a71210244df6a1db918b9637a43418c4727a5fd`，精确文件及 pointer 在 config.json 中，使用 `config.py <对应源文件> --out /tmp/config.json select '<pointer>'` 定向重取（DB 投影只比较记录字段）。
