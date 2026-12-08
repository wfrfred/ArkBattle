# 陨星 · 原备忘绑定摘录

来源：提交 `a68af5e5` 的[内容备忘](../../../content/operators/sniper/artilleryman/meteorite.md)。以下保留该版记录的资源版本、绑定字段、对象身份和解释；为历史取证摘录，并非额外的当前架构或验收契约。未重新核验原生。

- 现有 Spine `char_219_meteo/front/char_219_meteo.skel` 中 Attack 原长29/30秒、OnAttack 为8/30秒；Skill 原长31/30秒、OnAttack 为12/30秒。

- 维持二维命中圆和 30Hz 模型。S2 飞行时间影响施法占位；已核实普通、S1、S2 的逻辑弹道 Prefab 均配置速度 8、无抵达后延迟，因此三种炮弹共享该速度。普通与 S1 仍不依赖本轮施法寿命。实际 `skchr_meteo_2` 的 activeBuffs 定义 `meteo_s_2`，disableOverride=false、overrideKey 为空、overrideType 为 0；按现有同名覆盖组实现，不额外按来源拆组叠加。正常编队同名唯一，常规 SP 恢复下10秒减防短于技能间隔。
