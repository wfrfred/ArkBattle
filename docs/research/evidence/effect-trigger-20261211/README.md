# 普通 Buff 的首次等待与触发次数

2026-12-11，补核 [Case 01 §11.2](../../cases/01-buff-installation-and-parent-scope.md#112-普通-buff-的首次等待与触发次数2026-12-11-补核)。仅核对 Windows PC 客户端的普通静态路径，未运行游戏，未排除 XLua 或专用计时逻辑。DLL 和 metadata 的 SHA-256 见[本批清单](archive.json)，与下文引用的计时选段一致。

## 从安装到最后一次触发

1. **选择模式**。[Buff.Reset 选段](reset-trigger.json) #66613 在 `0x1806c87f6` 调用[次数转换](trigger-count.json)，第三个参数为 −1。模式 0 取零并关闭普通周期，模式 2 取 −1，其他模式取配置次数。模式 0 和 2 对应的 IMMEDIATELY、INFINITY 可对照[泥岩配置](../effect-recharge-and-contact-20261206/mudrock/configuration-compact.json)。
2. **设置首等**。[计时方法](timer-methods.json)中，PeriodicTimer.Reset #26697 将周期下限设为零，根据 `waitFirst` 把首余量设为周期或零。Buff.Reset 在 `0x1806c8983` 对非负自定义首间隔调用 SetRemainingTime #26702，余量取首间隔与周期的较小值。
3. **周期到期**。[有效性检查](../enemy-e6-a-20261211/native-methods.json) #26689 要求周期为正。[Buff.OnTick 选段](../effect-recharge-and-contact-20261206/buff/enabled-paths.json) #66647 在 `0x1806c7750–0x1806c77c2` 检查启用和触发资格，每 Tick 最多调用一次 OnTrigger。[同版本计时器与虚表](../buff-slowdown-20261212/timer.json)中，#66611 创建 PrecisePeriodicTimer，#26709 扣除步长，#26710 加回一次原周期。[寿命扣减](../p1f-time-range-20261210/time.json)在之后的 `0x1806c783b`。
4. **扣减次数**。[Buff.OnTrigger](timer-methods.json) #66646 先更新触发资格，再派发事件 2 并通知宿主。`0x1806c7b19–0x1806c7b22` 只递减正计数，本次调用没有因次数耗尽而结束 Buff 的分支。

迟钝资格、修正步长与同版本离线实验见[迟钝与普通 Buff 触发周期](../buff-slowdown-20261212/README.md)。

## 复查

从仓库根目录将 `game` 设为与清单指纹一致的客户端目录。复查两个地址选段及三个方法时，分别比对结果的 `bytesSha256` 和指令。原始记录中的工具环境与本机路径可不同。

```sh
skill=.agents/skills/arkbattle-native-research
uv run --locked --offline "$skill/scripts/native.py" --game "$game" --out /tmp/reset-trigger.json disasm-at 0x1806c87dc --max-bytes 0x1bc
uv run --locked --offline "$skill/scripts/native.py" --game "$game" --out /tmp/trigger-count.json disasm-at 0x1848046f0 --max-bytes 0x12
uv run --locked --offline "$skill/scripts/native.py" --game "$game" --out /tmp/timer-methods.json disasm 26697 26702 66646
```
