# 深靛技能攻击：无动画前摇与根／子 Ability 后摇

2026-12-08。核对深靛 S1、S2 攻击与蓄能的释放时间和执行占用。需要区分前摇固定为 0.4 秒、受攻击周期上限限制，以及蓄能子组件的特殊后摇是否适用于实际施放根。通用动画与周期政策仍见[案例 07](../../cases/07-action-timing-and-animation.md)。

## 配置及原生定位

- [prefab.json](prefab.json) 从 `charpack/char_469_indigo.74c987.ab` 的角色根对象沿 `_modes[2..5]._attack` 读取四个模式的实际根与 `_chargeAbility` 子组件，保留所需字段、对象哈希及 Bundle 指纹。另沿脚本 PPtr 的外部文件引用核对 MonoScript，确认根组件为 MultiChargeRangedAttack、子组件为 ChargeRangedAttack，非按字段命名推断。两个技能的前摇为 0.4000000059604645 秒，动画键为空，不等 OnAttack，timeMode=0，也不等在途弹道失效。
- [native.json](native.json) 保存同版客户端的选定方法、扩展指令区间、相关字段位置及类型继承证据。两个攻击类均直接继承 RangedAttack；只有子类 ChargeRangedAttack 自己声明 slot 82 的 OnWaitForPostDelay。它的 #93504 创建的等待器 #93529 先 yield 一次，之后返回 false。
- 实际根的 MultiChargeRangedAttack.CastToTarget #93668 的普通分支对有／无目标分别设定蓄能标记，最后均经过 AbilityStandard.CastToTarget；其 OnCastOnTarget #93669 在使用 ChargeableGroup 的蓄能路径调用组的 Charge，再接续 RangedAttack.OnCastOnTarget。根未覆写后摇 slot，继承 #93848 和等待器 #93875；无弹道失效等待的常规分支在 `0x180f9ce1e` 调用 EasyToStartAbility.OnWaitForPostDelay #94981，其等待器 #95006 调用 get_postDelay #94976 并交给 WaitForFixedSeconds。EasyToStartAbility.OnCastStart #94977 将 GetDuration 结果缓存到 m_cachedDuration，用于随后计算余量。get_postDelay 在 `0x180fcc3b6–0x180fcc422` 读取该缓存并扣除已用时间，最后取 max(0, 余量)。
- AbstractAnimatedAbility.UpdatePlaybackSpeed #94915 在有效动画不存在的分支保留初始攻击周期和缩放 1（`0x180fc10f7–0x180fc110b`），跳到 `0x180fc1387`。无 OnAttack 等待时，在 `0x180fc13f0` 取周期与 `_preDelay × animScale` 的 min，存入 m_preDelay；GetDuration #94914 返回 m_attackTime。因此在本配置周期 T 缓存为动作预算，释放等待为 min(T, 0.4 秒)。

## 复查

[extract.py](extract.py) 复用 skill 中的 native.py 与原有类型树解码器，仅提取上述内容；在原取证指纹不匹配时不复用固定方法号。输出使用独立目录，不覆盖本批原件。客户端方法按工具的 PE 区间读取，扩展区间另存；共享地址的大量无关 metadata 别名只记录省略数量。

```sh
batch=docs/research/evidence/indigo-attack-timing-20261208
game='/path/to/matching/Arknights'
uv run --with capstone==5.0.7 python "$batch/extract.py" --game "$game" --out /tmp/indigo-attack-timing-replay
```

[archive.json](archive.json) 登记材料哈希和可重提的方法选择器。通用 replay.py 可重提登记的方法和 Bundle，若要复查专用 Prefab 字段投影和补充的原生连续分支区间，使用上面的提取脚本。

## 证据边界

以上为本次客户端及所选模式资源的静态常规分支，不含运行时 XLua 核对、动画事件实测或精确到帧的调度比较。子组件的 yield 不可作为根执行的结束政策，亦不据此推断其他技能或蓄能类的后摇。
