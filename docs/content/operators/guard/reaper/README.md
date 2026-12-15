# 收割者（Reaper）

## 分支特性与一级模组

- 普通治疗选敌排除收割者。近战群体物理攻击先取自身合法阻挡对象，再按仇恨补入攻击范围内的普通地面敌方，去重且不限目标数。起手须有目标，每段释放重新选敌，同轮共享命中判定。首段无人可打时取消并清冷却，后续段只取消余段。见[海沫](highmore.md)与[隐德来希实际绑定](../../../../research/evidence/reaper-20261211/prefabs.json)。
- 特性在 HP 伤害输出时逐笔计数，被闪避或抵挡仍可回复。每 0.05 秒窗以实时阻挡容量封顶，窗口结束后首笔可立即消费，其余按 0.12 秒间隔恢复，每笔普通自身治疗 50 HP。项目量化为 2／4 Tick。海沫沿用全部 HP 伤害输出，隐德来希排除 BUFF 和生命流失。见 [Case 28](../../../../research/cases/28-damage-hooks-and-event-granularity.md) 与 [Case 71](../../../../research/cases/71-reaper-heartcandle.md)。
- REA-X 以特性黑板 `value` 将每笔回复改为 60 HP，窗口和攻击名额不变。
- REA-Y 每 0.5 秒按当前有效攻击格及朝向统计存活、逻辑在场、敌方的 Enemy。以根格判断，计入空中、隐匿，排除中立心烛。至少 2 名时攻速 +12，失格撤销。见 [Case 33](../../../../research/cases/33-targeting-and-targetable-pipeline.md) 与 [REA-Y 实际模板](../../../../research/evidence/reaper-20261211/holder.json)。

## 共享程序与边界

- [attack.ts](../../../../../packages/battle/src/content/operators/guard/reaper/attack.ts) 的 `targets` 只选合法阻挡对象和范围内普通地面敌方。`createAttack` 与双段替代攻击 `createDoubleStrike` 都使用这套标准选敌。两名干员的 S1 各自提供时序，海沫两段随动画缩放，隐德来希在首段释放后固定等 1 Tick。
- `behavior` 在起手和每段释放时调用同一个完整选敌函数，共用朝向、落空取消与冷却处理，并通过 `strikeTargets` 按序输出。[隐德来希 S3](../../../../../packages/battle/src/content/operators/guard/reaper/entelechia/s3.ts) 自行组合标准结果和心烛，再将选敌函数交给 `behavior`。
- [recovery.ts](../../../../../packages/battle/src/content/operators/guard/reaper/recovery.ts) 的 `traitHooks` 安装标准禁疗和固定回复，`outputRecovery` 接收输出谓词及逐笔回复程序，`recoveryHooks` 负责入场安装。海沫天赋另有独立的元素回复时钟。
- [module.ts](../../../../../packages/battle/src/content/operators/guard/reaper/module.ts) 的 `rangeSpeed` 管理 REA-Y 计数周期及攻速贡献。

## 已接入干员

- [海沫](highmore.md)（X，普通战斗）。
- [隐德来希](entelechia.md)（X／Y，普通战斗及专属心烛）。

## 分支验收

[L3 · reaper.test.js](../../../../../packages/battle/test/content/operators/guard/reaper/reaper.test.js) 覆盖全量群攻、容量上限、闪避回复及 Y 的动态范围、地空与中立资格。双段重选见[海沫测试](../../../../../packages/battle/test/content/operators/guard/reaper/highmore.test.js)，BUFF 排除见[隐德来希测试](../../../../../packages/battle/test/content/operators/guard/reaper/entelechia.test.js)。
