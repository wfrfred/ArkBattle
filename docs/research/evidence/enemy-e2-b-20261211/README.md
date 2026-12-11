# E2-B 卫戍经典 BOSS 实际绑定、限制和生命阈值（2026-12-11）

题定8家族/9 ID：1512、1513 两 ID、1516、1517、1525、1535、1539、2003。固定镜像 revision `9a71210244df6a1db918b9637a43418c4727a5fd`；仅 act3autochess V3_1_1 非教学活动配置及 60 个非教学 JSON（含共享 lookup）。以下是原表与本机静态客户端选择，不是实机战术回放。

- [configuration.json](configuration.json) 保存完整题定图鉴/等级 DB 数据、实际 `effectBuffInfoDataDict` 赏金生成（对应 `add_enemy_kill_gain_coin`）、同键奖赏描述与源指纹；9/9 由活动 effect 实际引用，静态关卡 JSON 中 0 字面 ID 引用，从而没有可记录的该 ID 静态等级/覆写/路线。不能由同场别的路线推为这些赏金的路线。原活动灾害、木桩、阴阳、血债控制器等依赖的检查只限选定字面键，未声称动态程序不可能生成它们。
- [manifest.json](manifest.json)：本机更新清单 V080，基础 26-11-22-02-54-32-24526330 与当前缓存 26-11-27-15-08-30-14016618。选中的 enemy bundles 18/19、弹道、token 及 MonoScript 同名同 manifest hash；在热更路径亦存在的弹道包字节 SHA-256 与基础相同。本片实际 Holder 为热更 `cb7c54`；[holder-comparison.json](holder-comparison.json) 证明选中43模板与基础版完全一致，记录两版指纹及原 Holder 对象锚点。
- [prefabs.json](prefabs.json)：322 行行为组件，零解析失败、322/322 MonoScript 精确按 CAB + PathID 连接。含8种 projectile、破损的木桩 `trap_017_wooden_broke`（1512 CutTree 派生；非题定 ID 不计入覆盖），并记录 DB token 节点。纯表现组件不列。没有从组件名断言全部内容已激活。
- [holder.json](holder.json)：精确选择实际 Prefab templateKey（含 SerializedState 内的嵌套节点）及递归字符串引用后的43模板，缺失0。保存完整事件节点，由 `holder.py` 解码；`loadFromDB` 的标准晕眩、抵抗、阴阳等配置在 configuration.json。

## 三条会改变玩法的定向原生事实

DLL SHA256 `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`，metadata SHA256 `b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`。类型字段、ABI、原方法及分段见 [native-types](native-types.json)、[native-bodies](native-bodies.json)、[native-fragments](native-fragments.json)，各指令涉及的黑板 literal 及 FP 函数/常量见 [native-literals](native-literals.json)、[native-callees](native-callees.json)。仅确认普通静态分支；不宣称排除活跃 XLua。

- **扎罗**实际 FearCage 367340257403004511，Holder2523，`BleedingDamageIncreasingReset.Execute` #100449 把 dynamic=-1；`BleedingDamagePerSec.Execute` #100453，0x18116d548..5f3 初始化 -1→0，0x18116d634..674 根据 _isRatioToMaxHp 取目标当前 MaxHP 乘 hp_ratio，0x18116d67c..756 根据 _isIncreasingToCap 累计 triggerInterval 后写入 dynamic 并以 Clamp(dynamic/duration_bleed,0,1) 乘额度；0x18116d7b9..7e6 再乘 triggerInterval。当前配置 .3、40秒、1秒，构成首触发 .0075 MaxHP 而非瞬时 30% 或 40s 固定总伤；每次取当前 MaxHP。公式 `CalculateDamageByAtkNoSource` 0x18116d87a 无源，不是 #22 真实来源而公式无源。0x18116d928..950 设置 skip modifier flag；无源命中、不回技、TRUE/LOSS 可沿 Case11、Case38 已有原语组合。实际 raw27 NOT_WITHDRAWABLE 的目标 Buff、各源端 derived SKILL_NOT_ACTIVATABLE 及清除/恢复 SP 见 Holder2521–23。Core 已有 `deployable.retreatRestrictions`，仅手动撤退受限；不是死亡或强制退出免疫。此处补 [Case24](../../cases/24-deployment-cost-and-supply.md#在场单位的手动撤退资格) 原表/客户端绑定证据。
- **锏**实际 Reborn ClearSp -4191270191004847670，Holder994 首次记录基线、应用事件7调用 `HpRatioTrigger.Execute` #102553。0x181200b2f..bb5 读取 times、hp_ratio、max_hp_ratio，0x181200cb1..d47 检查基线−当前比例与 times×阈值的比较 GT 及当前比例>0。0x181200d49..dbe 成功后赋 times=max(0,floor(差/阈值))+1，单次应用跨过多个档位只派一次动作而非补齐每一档。实际 ClearSpAction -727658881831931446 flags[18,1] FORCE_DISARMED、SP_RECOVER_STOPPED、clear_sp_on_start，另 Blink 的 ActiveBuffAbility raw3 BLOCK_FREE，归已有 #9；防御穿透 Holder991 只在目标实际阻挡 SOURCE 时生效，可由 sourceFormula 按本笔条件组合。

- **巨大的丑东西** Bird mode 4367774188900522592 没有 _combat。图鉴不可挡并不等于必须有 BLOCK_FREE。当前 [block-native](block-native.json) #78688 0x180ae5957..5969 普通阻挡检查 slot149 Enemy.get_hasCombat，失败即拒；其 0x180af798c 调 Unit.get_hasCombat #79836，检查当前 mode 的 Combat 对象，且另排 DISABLE_COMBAT。因此实际 Bird 无 Combat 即不能普通阻挡，具体内容切换既有阻挡限制即可，不创建额外异常身份。

此外：
- 自在两形的三份独立物法动态盾分别由 Holder24/23 消费，末层破盾才中断本次 Ability，归已有 #14。
- 双骑士相互 GlobalAura + SingleIdTargetValidator，Holder156 结束挂在幸存者身上的光环 Buff 时给 BUFF_OWNER 强化。不能由“同伴从未出现”推为已经触发。
- 复仇者实际插点重定向绑定可复用 [Case31](../../cases/31-route-operations-and-state.md) 与 [已闭合身份关系](../insert-patrol-20261107/reid/README.md)；当前选中模板6518仍是 BUFF_OWNER 提位置、BUFF_SOURCE 修改自身路线。未证明动态赏金的 PATROL/ALERT 交集。
- 自在动态地块/阴阳、锏暴雪标记、扎罗账款、杰斯顿 prison 标记及巨大的丑东西树木选择均保留配置；这些模式关联的生产者未在当前静态选定范围取得实际引用，不是新通用契约的独立证据。

## 复跑

仓库根目录执行；当前客户端更换后须重新定位相同版本指纹，不复用历史索引。

```sh
e=docs/research/evidence/enemy-e2-b-20261211
work=/tmp/ark-enemy-e2b-replay
python "$e/extract.py" --out "$work"
# 若本地正常依赖可用，直接 python/uv run。当前共享已安装 Capstone 目录可用：
PYTHONPATH=/tmp/ark-capstone python "$e/extract-native.py" "$work"
PYTHONPATH=/tmp/ark-capstone python "$e/extract-block.py" "$work/block-native.json"
python .agents/skills/arkbattle-native-research/scripts/archive.py --batch "$e"
```

未运行客户端、XLua 或项目构建／测试。
