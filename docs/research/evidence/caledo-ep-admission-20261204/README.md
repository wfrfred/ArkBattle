# 镜匠 S2 接收转元素损伤的普通准入

2026-12-04，EP-03 定向补查。静态 Windows x64 IL2CPP v29 普通 fallback（未运行客户端、未核实活跃 XLua 或特化 GameMode）。本批只闭合 `caledo_s_2[damage_convert]` 新建 EP Modifier 的准入、取消、提交入口，不决定产品架构或修改代码。

## 输入与选择

本轮 GameAssembly.dll（225162728 bytes）SHA-256 `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`；global-metadata.dat（47084612 bytes）SHA-256 `b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`。地址与编号只适用本输入。按名称重新选取，未复用旧版地址。完整输入身份、实际使用的方法签名、必要字段位置及关键指令摘录在三个 JSON 内；不归档排查期间提取的无关完整体。

- [当前真实配置与装配](../caledo-s2-damage-talent-20261204/content.json)：Holder 的 `caledo_s_2[damage_convert]` 事件10，先筛选未取消的物理／法术 HP Modifier，再执行 ANGER 的 `ApplyElementDamageBasedOnDamageValue`（来源 BUFF_OWNER，目标 MODIFIER_TARGET），最后执行 DamageScale。
- [gate-native.json](gate-native.json)：Execute、ApplyModifier、_OnApplyingModifier、OnTakeEPDamage、DoApplyModifier、_DoApplyEPModifierInternal、EPFreeAll、不可伤调用签名及 alive。
- [gate-dispatch.json](gate-dispatch.json)：新建 EP Modifier、普通 GameMode 许可、接收通知容器、动作目标签名及相应类型身份；检索覆盖相关虚入口的同名实现。
- [gate-constructor.json](gate-constructor.json)：EP 构造器、阵营验证、Character.alive、实际 EP 计算入口的签名与必要共享标记枚举。

## 决定性分支

`ApplyElementDamageBasedOnDamageValue.Execute` #100496 的普通分支解析来源、目标，检查存在性、原 HP Modifier 未取消及当前 value > 0、目标 alive（slot40）、配置伤害类型；读取黑板比例（默认 FP1）及元素类型；在 `0x18116aeb4..aeda` 重读当时工作 value 并乘比例；`0x18116af00` 调 CalculateElementDamage，`0x18116af1f` 调 NewElementDamageModifierAfterCalculate，再同步调用目标 ApplyModifier（`0x18116af24..afa2`，第三实参 force=false）。调用后直接置返回 al=1（`0x18116afa7`），不以 EP 修改是否成功而返回 false。

当前构造 `Modifier.NewElementDamageModifierAfterCalculate` #73052 在 `0x1809525cc..5e1` 传 EP=5、MINUS=2、value、source、target、playerSide=0。构造器 #73049 转入 #73048，初始化整个 struct 为零，`0x18095452e` 明确写 sharedFlagMask=0（unboxed +0x3c）。不复制原 HP 的 shared flags、取消理由豁免或环境伤害标记；没有 SKIP_MODIFIER_EVENT（0x80）、force 或镜匠专属豁免。构造后设所选 elementType，并由 CheckElementModifierValid #80573 在 `0x180b6d984..988` 检查目标 side != 4（NEUTRAL，既有 Case20）。本体没有检查恢复状态。Character.alive #78073 是 slot40 覆盖，先检查非 dummy 后调用 Entity.alive（再有派生条件）；本例限定正常在场存活的镜匠。

`Entity.ApplyModifier` #68202：检查 alive／初始取消，检查 0x80 决定普通接收或 skip；未 skip 的普通路径在目标前置／来源输出后 `0x180733cab` 调用 _OnApplyingModifier #68204。后者先发通用应用前接收，然后 `0x180743c11` 判 isElementDamage；相应分支内联 OnTakeEPDamage #68248 的普通逻辑（不是另一次虚派发）：`0x180743c7c..cb0` force=false 才检查 EPFreeAll 并 Cancel(NONE)，`0x180743d1c..d45` 检查 IsUnhurtableWithModifier 并 Cancel(UNHURTABLE)，`0x180743d62` 仍调用 BuffContainer.OnTakeEPDamage（容器用事件 0x44=68 检查并派发有效 Buff）。`0x180733cca..cd1` 返回后检查取消，拒收不进入提交。EPFreeAll getter #68053 直接读取异常索引21（`0x180749249`）。

未取消的普通 DefaultGameMode 许可为 true（#85112，`0x180ce7b2e`）；ApplyModifier 在 `0x180733efa` 前经虚表 +0x900=slot124 派发 DoApplyModifier，Character 无该槽覆盖。该方法 #68220 的 EP targetType=5 分支在 `0x180735aaa..ab1` **不区分 force** 再次检查 EPFreeAll，命中即拒绝。未命中则合法单元素分支传本型与原 force 给 _DoApplyEPModifierInternal #68221（`0x180735b61`），加 finalDelta 到当前该型 EP，`0x18074305b` 到 SetEpInternal。该内部方法 `0x180742fd0..743009` 对 EP 数组仅查非空／索引范围，`0x18074301a` 取 finalDelta，再 `0x180743040` 相加，未查 oldEP>0，本准入路径不因旧 EP 为0或与原爆发同型自动拒收。

**条件性结果**（I）：若原爆发 A 同步开始伤害发生在其恢复标志建立之前，且没有其他接收禁止、普通损伤／元素类型和目标均合法，则本转换生成的正 ANGER EP 请求走上述普通准入，有资格递减 / 到零触发后续控制器；不是“忽略恢复”的特化。若受伤时已在恢复（因此 EPFreeAll 已有效），同样的转换不会改写 EP；仍可能有资格前业务／EP 接收通知，但不是成功施加。转换节点自身在调用后返回 true，不能据此推出 EP 扣减成功；其后的 HP DamageScale 不因 EP 准入失败自动跳过。具体控制器重入结果、伤害链、后续节点与天赋由同次 EP-03 其他证据分别闭合。

## 复跑

从仓库根目录执行。以下 `--body` / `--search` / `--owner` 参数可从每个 JSON 的 `result.selection` 原样重建；复用仓库已锁定的提取器（它使用 Skill 的 Native 实例，按方法名选取后保留临时完整片段），再使用本批 project.py 按所列版本地址投影必要原始指令／字段／签名。配置应沿上面的独立内容批次重取。

```sh
export UV_CACHE_DIR="$PWD/.cache/uv"
export game='/home/wfrfred/.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights'
batch=docs/research/evidence/caledo-ep-admission-20261204
work=.cache/native-research/caledo-gate/replay
mkdir -p "$work/raw" "$work/selected"
python3 - "$batch" "$work" <<'PY'
import json, os, subprocess, sys
from pathlib import Path
batch, work = map(Path, sys.argv[1:])
for name in ('gate-native.json', 'gate-dispatch.json', 'gate-constructor.json'):
    selection = json.loads((batch / name).read_text())['result']['selection']
    command = ['uv', 'run', '--locked', '--offline',
               'docs/research/evidence/facing-semantics-20261113/extract.py',
               '--game', os.environ['game'], '--out', str(work / 'raw' / name)]
    for key in ('search','body','body_index','body_prefix','owner','xref'):
        for value in selection[key]:
            command.extend(['--' + key.replace('_', '-'), str(value)])
    subprocess.run(command, check=True)
subprocess.run(['python3', str(batch / 'project.py'), '--input', str(work / 'raw'),
                '--out', str(work / 'selected')], check=True)
for name in ('gate-native.json', 'gate-dispatch.json', 'gate-constructor.json'):
    before = json.loads((batch / name).read_text())
    after = json.loads((work / 'selected' / name).read_text())
    assert before['provenance']['client']['dll']['sha256'] == after['provenance']['client']['dll']['sha256']
    assert before['provenance']['client']['metadata']['sha256'] == after['provenance']['client']['metadata']['sha256']
    for key in ('methods','fieldOwners','bodies'):
        assert before['result'][key] == after['result'][key], (name, key)
PY
python3 .agents/skills/arkbattle-native-research/scripts/archive.py --batch "$batch"
```

通用 replay 可按 manifest 对当前签名／方法重提入口范围，以上专用投影与选择范围保留完整复跑命令。ApplyModifier 尾部跳转表含非指令字节、个别原始片段 fullyDecoded=false；已选摘录仅覆盖决定实际调用的分支，本批不对所有内联 jump table/XLua 或其他 GameMode 作全称判断。
