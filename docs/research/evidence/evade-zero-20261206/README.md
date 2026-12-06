# 物理闪避与零工作值（2026-12-06）

固定表的 `evade_physical` 在 ON_TAKE_DAMAGE 只配置 Evade(PHYSICAL, ALL)，无另行数值过滤。本机 11-24 客户端指纹、方法选择及关键指令摘录见 [selected.json](selected.json)。普通静态 native fallback：

- CalculateDamageBySource（80568）与 CalculateDamageByAtkNoSource（80569）的公式结果直接进入 NewDamageModifierAfterCalculate（73050/73051）；构造 fallback（0x180954390）写入原值及默认未取消原因。ApplyDamage.Execute（100264）创建请求后调用 Entity.ApplyModifier（68202），没有零值拒绝。
- _OnApplyingModifier（68204）依 get_isDamage（73005）的伤害类型和 HP 目标分类，不读取数值。Entity.OnTakeDamage（68246）进入 BuffContainer.OnTakeDamage（66909）；容器依有效 Buff 枚举，Buff.OnTakeDamage（66673）将当前 Modifier 改写接续到后项，无归零停止。
- Evade.Execute（100025）检查取消、伤害分类、途径及类型，经过概率判断后尝试 Cancel(MISS)；仅成功才通知 OnEvadeDamage。未取消的数值 0 不排除；固定数值标志不禁止取消。忽略 MISS 权限在 Cancel 的权限检查生效。

复查用 `native.py disasm <selected.json 中的方法索引>` 或 `replay.py`；构造器片段用 `native.py disasm-at 0x180954390`。摘录只保留决定结果的分支，省略无关初始化及运行时补丁路径。

此结论与 [PRTS 伤判效果](https://prts.wiki/w/伤判效果) 的归零后停止闪避的概括存在差异；限定当前客户端普通静态路径，不宣称在线或 XLua 行为，不推广到未产生请求或跳过接收事件的特殊内容。详见 [Case 38](../../cases/38-damage-classification-and-permissions.md)。
