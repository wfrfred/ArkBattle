# 麻痹拒绝释放与震颤中断

2026-12-12，补 [Case 19 §9](../../cases/19-effect-selection-and-immunity.md#L186)。本机 Windows x64、metadata v29，限普通 Enemy 与 AbilityStandard 的原生分支。[指纹](native.json#L5)与 [Case 89](../b5-primal-caster-20261211/archive.json) 和 [Case 101](../b6-ritualist-20261211/archive.json) 的 DLL、metadata 分别相同。配置另按镜像 `9a712102` 核对，[两份原表散列](../b5-primal-caster-20261211/tables.json#L32)与 Case 89 一致。未运行游戏或验证 XLua、特化能力及同帧顺序。

## 普通释放的静态路径

1. Case 101 的 MoveNext #64667 先[通知释放前观察者](../b6-ritualist-20261211/native.json#L18274)，后调 [OnSpellStart #64594](../b6-ritualist-20261211/native.json#L21521)。后者经 [slot 136](../b6-ritualist-20261211/native.json#L23586) 调用 [Enemy.CanDoAbilitySpellOn #78797](native.json#L91)。
2. 能力有效、slot 26 的 `ignorePalsyInterrupt` 为假、家族命中掩码 3 时，0x180ae5422 读 [get_isPalsy #68038](native.json#L163)。有效 PALSY（39）使 0x180ae542b 写出原因 4 并返回 false。这里没有检查 PALSYING（40）。其余普通路径转 Entity #68265 继续判定。[枚举值](native.json#L29)
3. [拒绝分支](../b6-ritualist-20261211/native.json#L23917)经[虚调用](dispatch.asm)传入 slot 66、原原因和 `resetCd=false`，返回 false，绕过成功分支的 ExecuteSpell。[FinishIfNot #64532](native.json#L202) 在仍施法时[将原因传给 slot 56](finish-if-not.asm)。[OnCastEnd #64598](native.json#L224) 在[续段](on-cast-end.asm)写入 `abilityFinishReason`（+0xbc），主人有效时通知 [Entity → BuffContainer → Buff.OnAbilityFinish](native.json#L240)（#68230、#66937、#66684），对可响应的 Buff 派发事件 17。

## 配置与反例

标准层按 [ON_ABILITY_FINISH 的 PALSY 原因](../b5-primal-caster-20261211/tables.json#L9497)强制触发。[ON_BUFF_TRIGGER](../b5-primal-caster-20261211/tables.json#L9392) 的 lock 防同步重入，尝试安装独立震颤允许失败，随后保层或扣层并执行 TriggerPalsy。[Enemy.OnTriggerPalsy #78796](../b5-primal-caster-20261211/native.json#L12919) 检查 40，无效直接返回，有效才可能调用 [DoFinish](../b5-primal-caster-20261211/native.json#L13025) 并请求震颤状态。只对震颤有 Immune／Anti 时，即便没有有效震颤，释放也已被 39 拒绝。

另一路从 [ON_ABILITY_START](../b5-primal-caster-20261211/tables.json#L9471) 安装[一次性两秒触发项](../b5-primal-caster-20261211/tables.json#L9161)，到期[在宿主上触发麻痹层](../b5-primal-caster-20261211/tables.json#L9819)，没有直接调用释放检查。以下为**静态推断**。仅震颤免疫、无保层或其他层数变化、行动未被其他效果打断且释放晚于两秒时，一层扣尽可通过麻痹检查，两层扣至一层则仍拒绝释放并再次触发。重入保护只覆盖同步调用。

[OnEnter #78966](../b5-primal-caster-20261211/native.json#L11501) 在 40 有效时走[进入通知](../b5-primal-caster-20261211/native.json#L11842)。[OnTick、CheckSwitchOut、OnExit](native.json#L304)（#78968、#78969、#78967）显示 40 失效后可切出，退出时清理震动表现。所核路径未见在[震颤自身 0.5 秒](../b5-primal-caster-20261211/tables.json#L9154)之外另设恢复期的依据。

## 复查

在仓库根目录设置 `game` 为同版游戏根目录。按 [清单](archive.json) 重取方法、类型和三个独立代码段，按 VA 对照摘录。指令间有省略，三个 asm 的首地址为各自的 `disasm-at` 入口。

```sh
skill=.agents/skills/arkbattle-native-research
batch=docs/research/evidence/palsy-release-20261212
uv run --locked "$skill/scripts/replay.py" "$batch" --game "$game" --out .cache/native-research/palsy-release-replay
```

重取类型可核字段名与索引。枚举值另查同指纹 `global-metadata.dat`，以 v29 表 7 的 `fieldIndex` 匹配 [field](native.json#L29)，表 8 起点加该行的 `dataIndex` 即 `metadataOffset`。所选四个非负整数的压缩编码均占一字节，十六进制 `byte` 右移一位即记录值。
