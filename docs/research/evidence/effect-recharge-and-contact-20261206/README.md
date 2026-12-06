# 充能时钟与光环接触

2026-12-06 补核。区分周期 Buff 停用后的时钟、泥岩盾层与充能的关联、造型仪光环接触与受方 Buff 生命周期。原生结论不以 ArkBattle 当前接入内容为适用范围。

## 来源与适用范围

本机 PC 客户端，metadata 29，GameAssembly.dll SHA-256 `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`，metadata SHA-256 `b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`。并核对实际角色／召唤物 Prefab、基础 Holder 和热更新 Holder；资源指纹与对象选择记录在各摘录内。以下为普通静态实现路径及配置的结论，未运行战斗，未核实运行时 XLua 覆盖和 Unity 碰撞回调的精确帧序。

## 周期 Buff 的停用

[enabled-paths.json](buff/enabled-paths.json) 的 `Buff.OnTick #66647` 在 `0x1806c7750–7757` 查询 enabled 并跳过 trigger timer 更新／检查；实例保存自己的 `m_triggerTimer`（见 [fields.json](buff/fields.json)）。启用及停用动作不隐式重置该计时器；[_UpdateIsEnabledIfNotFinished 的分支](buff/enable-branch.json)及[重新启用路径](buff/reenable-branch.json)确认状态和属性维护、启停事件而非 Reset。故普通周期业务暂停并续接余量，而非停用期间累计待补周期或重新开启一个完整周期。具体启停动作仍可能主动改变状态。寿命倒计时与周期触发独立，见[案例 01 §9.4](../../cases/01-buff-installation-and-parent-scope.md#94-到期减层结束与回收)。

## 泥岩

[实际配置](mudrock/configuration-compact.json)定位 `char_311_mudrok.19df37.ab` 中 Talent 的 PassiveBuffAbility；其同时安装 `mudrok_t_1[recharge]` 与 `[init]`。基础与热更新 Holder 的十个相关模板一致。普通版本及 X 模组模板的充能控制程序一致，X 增加破盾回 SP；未追溯运行时模组替换分派。

- 初始盾由 init 建立。recharge 自身持有周期，按有效盾层组合决定是否补入下一层；普通沉默、晕眩、冻结、浮空与束缚的 disable flags 均为 false。盾层不是 recharge 实例本身。
- 在二／三层上限的普通模板中，最后一层 `shield_a` 的开始事件结束 recharge，结束事件重新建立 recharge；满层期间并无保留旧充能相位的普通路径。新 recharge 等待首个 interval（表中 9 秒；[真实常量](mudrock/interval-literals.json)）。[原生选段](mudrock/native-compact.json)的 Reset #66613、OnStart #66644、OnFinish #66645、FinishBuffsById #99495 对应这些程序。
- ContainsBuff #66855 与 TryGetFirstBuffStackCount #66862 均筛选 enabled。因此单独停用盾层不能等价为停用充能 Buff；有效层数判定会忽略未启用的盾。
- [PRTS 泥岩](https://prts.wiki/w/泥岩#天赋)及[伤判效果](https://prts.wiki/w/伤判效果)对周期补盾与稳定的伤判取得顺序有玩法描述，但不直接确定满层期间充能相位。调查时项目采用满层仍推进充能的政策，与本轮静态模板结果不同；随后经确认撤销该取舍，采用满层破盾后重新计时，见[内容备忘](../../../content/operators/defender/juggernaut/mudrock.md)。

## 造型仪

见[光环配置及实现摘录说明](roberta/README.md)。实际 AuraAbility 配置在离开接触或卸载时移除受方效果。原生接触成功的判定独立于受方 Buff 安装成功；只有未通过目标资格的进入才周期重试，已登记接触期间被拒装／结束的子 Buff 不重装。来源失去空间存在时光环接触应失效，重新出现可建立新接触；不恢复已消费的库存。完整原生 Ability.Detach 还会结束来源的 withdraw Buff，不等同于可恢复的暂时输出停用。参见 [PRTS 光环](https://prts.wiki/w/基础数据#光环)。

## 复查

从仓库根目录执行，`$game` 为客户端根目录，`$batch` 为本批次相对路径。native.py 需要 capstone（本次 5.0.7）；按 skill 的 uv 入口或同版本 Python 环境运行。

```sh
python .agents/skills/arkbattle-native-research/scripts/native.py --game "$game" --out /tmp/buff-enabled.json disasm 66600 66642 66643 66647 66771
python .agents/skills/arkbattle-native-research/scripts/native.py --game "$game" --out /tmp/buff-enable-branch.json disasm-at 0x1806cec9a
python .agents/skills/arkbattle-native-research/scripts/native.py --game "$game" --out /tmp/buff-reenable-branch.json disasm-at 0x1806cef41
python "$batch/mudrock/extract-compact-config.py" --game "$game" --out /tmp/mudrock-config.json
python "$batch/mudrock/extract-compact-native.py" --game "$game" --out /tmp/mudrock-native.json
python "$batch/mudrock/decode-literals.py" --game "$game" --out /tmp/mudrock-literals.json
python "$batch/roberta/extract.py" --game "$game" --out /tmp/roberta-aura
```

通用 archive/replay 对热更新 Holder 的路径推导有限制，复取配置使用上述批次脚本的实际 PersistentData 路径和指纹。历史案例及原件不替换。
