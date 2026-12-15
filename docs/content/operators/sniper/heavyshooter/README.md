# 重射手（Heavyshooter）

原表子职业 `closerange`，作战分类 `SNIPER / HEAVYSHOOTER`。已接入[鸿雪与打字机](pozemka.md)。依据 [Case 82](../../../../research/cases/82-pozemka-typewriter.md) 和[固定表、组件与模板](../../../../research/evidence/b4-heavyshooter-20261211/README.md)。

- [射击](../../../../../packages/battle/src/content/operators/sniper/heavyshooter/attack.ts)按射手自身朝向与当前范围，从地空普通伤害候选中按常规仇恨取一名，单体追踪、远程物理。没有优先空中、最近优先或距离衰减。与其他狙击的近距离伤害加成无关。起手、续轮、释放点及技能附伤归具体能力。
- [正前标记与 ARC-Y](../../../../../packages/battle/src/content/operators/sniper/heavyshooter/focus.ts)按部署朝向覆盖 5-1（含本格和前五格），可覆盖装置和不可选敌人。倍率在公式阶段、忽略物闪在输出阶段分别核对标记来源。保留来源失手与抵挡。技能可以独立使用正前标记。
- ARC-X 一级减本体再部署时间，由标准模组属性解析及普通卡直接消费。两条模组的高阶天赋、召唤物属性和所属关系由个人装配。

[分支验收](../../../../../packages/battle/test/content/operators/sniper/heavyshooter/heavyshooter.test.js)覆盖普通仇恨、正前来源与模组权限。其他重射手的个人动作及技能尚未核实。
