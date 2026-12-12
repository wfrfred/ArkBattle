# 迟钝与普通 Buff 触发周期

2026-12-12，补核 [Case 39](../../cases/39-death-attribution-and-attribute-ranges.md) 中 [PRTS 所述触发频率补偿](https://prts.wiki/w/衰减率)。Windows PC 客户端指纹与 [12-10 的时间选段](../p1f-time-range-20261210/time.json) 相同，DLL、metadata v29 和模板表 SHA256 见 [timer.json](timer.json)。仅核普通原生静态分支，未运行游戏，未排除活跃 XLua、特化动作或其他间接调用。

## 资格从哪里来

- [Reset 选段](qualification-path.json) 与 [独立许可方法](timer.json) 相互印证。#66613 在 0x1806c8da6 调 #66772，0x1806c8db2–8db5 同一结果保存在 BL 和 m_isStatusResistable(+0x1f5)。内联 #66773 在 0x1806c8e0e 检查 BL，假则直接写假，真才比较模板键，0x1806c8e6b 写 m_canSlowDown(+0x1f6)。[偏移扫描](scan.json) 覆盖 Buff 声明的 243 个方法，直接访问 +0x1f6 的普通路径仅发现该次写入和 #66776 的读取。
- #66773 的配置读取经 RIP 槽 0x188cc7540（usage 0xc007b5ed，method spec 252662，ConstTable 的 BattleMiscData）取 miscConfig(+0x20) 和 slowDownTemplateKey(+0x30)。原表镜像提交 `9a71210244df6a1db918b9637a43418c4727a5fd`，`assets/arknights-game-data/zh_CN/gamedata/battle/battle_misc_table.json` 第 10247 行值为 `slow_down`，SHA256 `ed684500ee5295d1d44e79cf1c615963535de8e5fea6c357ba3ded20c349c3e5`。
- [标准模板](../core-attribute-audit-20261209/templates.json) 的外层成功后建立跟随父项结束的 `slow_down_internal`。其竞争键为 `slow_down`，资格比较取的是模板键。该子项配置为自动判断且异常列表为空，常规自动判定未取得抵抗资格。外层即使可抵抗，也不会因自己的迟钝延长寿命，独立的抵抗仍有效。

## 有没有第二次修正周期

1. [计时器选段与虚表](timer.json) 中 #66611 创建 PrecisePeriodicTimer，#66613 在 0x1806c884a 读配置，0x1806c8888 用黑板取值或回退配置，0x1806c88ec 把结果直接传给 #26697。普通周期与可选的首次等待分开，后者经 #26702 设置，不含迟钝采样。
2. [步长及两个消费者](../p1f-time-range-20261210/time.json) 中 #66776 先按[状态抵抗](../../cases/19-effect-selection-and-immunity.md#8-专属异常抗性2026-12-04-补核)修正步长。0x1806cdae4 比较保底后的除数与零，两路在 0x1806cdb19 汇合。0x1806cdb91 检查迟钝许可，获准后读 owner 的实时乘数，乘回同一 FP 步长变量。#66647 在 0x1806c778d 从 [rsp+0x148] 取修正步长，0x1806c783b 扣期限。触发路径还要求启用、可用次数及有效周期。
3. 分派助手 0x18000e3a0 和 0x180005610 按 slot 调用。slot 5 对应 #26709，直接减去传入的步长。slot 4 对应 #26706，比较余量与零。就绪时 slot 7 对应 #26710，只加回一次原周期，保留超期量，再调 OnTrigger。未见倒数补偿。
4. [属性通知选段](attribute-change.json) 衔接 [ID 36 分发和行动重算](../p1f-time-range-20261210/time.json)。#68236 的迟钝分支只遍历 m_abilities(+0xe0)，通知 slot 62 后经 0x18073acbb 退出。#64528 基类无操作，#94900 的 ResetButKeepProgress 作用于行动自身冷却。#79986、#78286、#78741 未见转交 Buff 计时器，敌人移动时另更新动画。
5. Buff 内 +0xa8 的 14 处非栈候选中，#66567 为静态热更字段，#66765 为 BuffData.priority。其余来自构造、初始化、读取周期、取得计时器、显式重置和 Tick。#66586 两处直接调用中，#75660 读复活进度，[#103457](../palsy-decay-20261204/README.md) 按普通及麻痹抗性重设专用间隔。另有 #99675 → #68114 → #66836 → #66619，显式将有效周期余量清零。固定模板表中的对应绑定各见 `palsy_resistance_timer` 与 `enemy_duel_round_start[reset_timer]`。两者均无通用迟钝补偿的证据。

## 复查

从仓库根目录使用 native research 工具环境（Capstone 5.0.7），设置 `game` 为上述客户端目录。两个筛查脚本线性解码至下一已知方法入口，结果用于定位候选，不能证明所有字节都可达或排除跨类内联、别名与间接调用。[timer.py](timer.py) 另核对 E8/E9 命中位于真实指令边界。[scan.py](scan.py) 输出复核时比较 result，provenance 可含本机路径。

```sh
batch=docs/research/evidence/buff-slowdown-20261212
export PYTHONPATH=.agents/skills/arkbattle-native-research/scripts
python3 -B "$batch/scan.py" "$game" /tmp/buff-scan.json
python3 -B "$batch/timer.py" --game "$game" > /tmp/buff-timer.json
cmp /tmp/buff-timer.json "$batch/timer.json"
```

其余 JSON 的 result 或 result.windows 逐项使用 `native.py disasm-at <address> --max-bytes <end-address>`，核对 bytesSha256 与所列指令。abilityField 取自 `Torappu.Battle.Entity` 的非静态 m_abilities。
