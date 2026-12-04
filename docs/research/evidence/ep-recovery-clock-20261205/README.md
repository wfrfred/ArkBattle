# EP_BREAK_RECOVER_SPEED：根 Buff 的时间步长与子程序的生命周期（2026-12-05）

仅核普通 native 路径；无实机、活跃 XLua 或特殊模式验证。当前客户端与 [2026-12-04 冷冻抵抗](../cold-state-resistance-20261204/README.md)、[镜匠恢复控制器](../caledo-ep-controller-20261204/README.md) 同一指纹（DLL `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`、metadata v29 `b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`）。复用已归档方法；本批只补决定哪些 Buff 的时间被缩放的 discriminator 和实际模板。

## 主时钟及资格

- EPController.OnTick #68299 普通恢复使用 `deltaTime × owner.epBreakRecoverSpeed` 推进唯一恢复进度（上批已证），并非属性的唯一消费者。
- Buff.Reset #66613（上批 selected-native 及其旧版本同名方法交叉依据）：`0x1806c8e74` 调用 _InitIsEpBreakBuff #66774，`0x1806c8e7b` 将 bool 写入自身 +0x202。
- [#66774 完整普通区间](init-ep-break.json) 枚举 EPBreakBuffDB：`0x1806cbe16..1d` 取 singleton，`0x1806cbe53` 获取枚举器，`0x1806cbef3` MoveNext，`0x1806cbf88..97` 取当前 key/value 的 value 对象及 +0x18 字段，`0x1806cbfa0` 读取本 Buff.get_key，`0x1806cbfbb` List<string>.Contains(key)。命中在 `0x1806cbfdf` 返回 true，枚举无匹配在 `0x1806cc05b` 返回 false。
- 泛型共享调用无普通 method alias，[独立 metadata usage 解码](discriminator-metadata.json) 确定前者泛型类型是 EPBreakBuffDB，后者 List<string>；EPBreakBuffData +0x18 字段直接为 elementBuffs。固定 EP 表五种 elementBuffs 各只包含精确根 key `ep_break_sanity/water/fire/dark/anger`（[本批固定配表](clock-templates.json)）。不是前缀、模板名、派生关系、恢复当前类型或恢复 flag 的判断。
- 已归档 [#66776 普通分支](../cold-state-resistance-20261204/block-0x1806cd9f7.asm) `0x1806cdb3f..b46` 判断 +0x202；真时 `0x1806cdb63` 每次读取 **当前 owner** 的 epBreakRecoverSpeed，`0x1806cdb89..b8e` 乘本次 dt 写回。无 recovery flag、type、追踪列表成员检查。因此仍存活的根即使不在本轮恢复跟踪中，也使用宿主的当前速度。假时跳过这一乘法。
- #66647 OnTick 的 `0x1806c770f` 调上述 byref 预处理；同一栈 dt `[rsp+0x148]` 在 `0x1806c778d..779a` 用于 PeriodicTimer 推进（满足 enabled／trigger 等许可），`0x1806c781c..7842` 用于扣剩余寿命，`0x1806c7892..78c6` 用于累计已用时间。见 [当前控制器批次](../caledo-ep-controller-20261204/README.md)（方法 #66647 及 `native.py disasm 66647`）。若一个被列为根的 Buff 有周期程序，该程序也消费变速 dt；但实际标准五型的相关周期输出恰好在其他 key 上。

## 当前模板决定的效果边界

以下为固定镜像配表与实际安装 Holder 的 [选择投影](clock-templates.json)，共同推导：

| 内容 | 根与子项 | 变速后果 |
| --- | --- | --- |
| 凋亡，我方角色 | ep_break_dark 只在 event0 创建派生 ep_break_dark_char；后者创建 sp_loss、ep_break_dark[damage]（periodic_magic_damage，event2） | 周期子项使用普通 dt；根剩余寿命按速度变化，派生链随根结束，因此变速改变输出窗口，不直接改变每跳间隔。 |
| 凋亡，敌方 | ep_break_dark 派生 ep_break_dark_enemy；后者派生 ep_break_dark[damage]（periodic_element_damage，event2）、ep_break_dark[ratio_atk]（LIMITED，duration=15），后者自身 event0 创建减攻，event2 FinishDerivedBuff→更新 atk→重新创建 attr_down[atk] | 周期伤害、减攻缓动、子项自身期限均普通 dt；加速根可提前截断，减速根也不保证有独立 15 秒限定期限的 ratio_atk 被延长。 |
| 灼燃 | ep_break_fire 派生 char/enemy；即时伤害仍 event0；char 创建派生无限 ep_fire_magic_res_down，enemy 派生 INFINITY 的 ep_break_fire_enemy 自带 -20 MAGIC_RESISTANCE | 根变速改变减抗持续窗口，不改变即时伤害执行顺序；减抗本身不需要独立周期时钟。 |
| 狂躁，敌方 | ep_break_anger 派生 INFINITY ep_break_anger_enemy，event2 发生累积元素伤害；其攻速子项也派生 | 敌方周期程序普通 dt，窗口跟随加速／减速根，不使周期自身加速。 |
| 狂躁，我方角色 | ep_break_anger 创建非派生且不随父结束的 ep_break_anger_char，LIMITED/ep_break_duration（15 秒）、每 1 秒真实伤害 event2，自身另有派生攻速 | 子项自身不是 EP 表根 key；根变速、控制器结束均不直接改变独立程序的期限、周期或下属攻速。 |

这里的派生结束指普通 Buff.OnFinish 路径清理派生（昨日 #66645）；不声称由此已经严格复查所有同 Tick 的周期输出先后。表中不将配置数值等同于实机验证。

## 直接缩时不同于变速

昨日 #68300 0x18075d62a 对当前控制器跟踪根调用 SubtractRemainingTime；#68301 即时刷新 EP 并可能完成恢复。旧版 [SubtractRemainingTime #66118](../buff-group-expiry-20261111/expiry/native/SubtractRemainingTime-66118.asm) 对正数、LIMITED 的路径只扣自身剩余寿命并 clamp0；到零调用 DecStackCntOrMarkFinish，不直接修改周期 timer、派生子项自己的时间或独立子程序。当前 #68300 已复证调用关系，未以旧地址冒充当前原体。当前普通结束路径会清派生，故跟踪根的早期结束可以截断绑定子项的输出窗口；独立狂躁 char 不在跟踪列表内，不能据此缩短其自身期限。未验证当栈立即执行所有子项 OnFinish；不追同帧竞态。

## 复查

从仓库根目录，设置 `game` 为相同指纹的安装路径：

```sh
skill=.agents/skills/arkbattle-native-research
batch=docs/research/evidence/ep-recovery-clock-20261205
work=.cache/native-research/ep-recovery-clock-replay
export UV_CACHE_DIR="$PWD/.cache/uv"
uv run --locked --offline "$skill/scripts/replay.py" "$batch" --game "$game" --out "$work" --method 66774
python3 -B "$batch/extract-discriminator.py" --game "$game" --out "$work/discriminator-metadata.json"
python3 -B "$batch/extract-clocks.py" --game "$game" --out "$work/clock-templates.json"
uv run --locked --offline "$skill/scripts/native.py" --game "$game" --out "$work/buff.json" disasm 66613 66647
```

配表脚本使用本机资料镜像固定提交 `9a71210244df6a1db918b9637a43418c4727a5fd`、已核对字节哈希；Holder 选择亦核对同一实际安装包哈希。分段方法必要时从昨日归档选中分段入口复跑（勿覆盖历史）。
