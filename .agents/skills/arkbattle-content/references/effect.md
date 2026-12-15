# Effect 编写

领域权威：[Effect](../../../../docs/architecture/effect.md)、[属性](../../../../docs/architecture/attribute.md)、[Lifetime](../../../../docs/architecture/lifetime.md)、[接口约定](../../../../docs/architecture/api-conventions.md)。以下按选择机制、构造实例、维护状态、清理和验收的顺序编写；实际共享配方与测试查[公共设施目录](../../../../docs/content/common/README.md)及所属分支 README。

## 1. 选标准效果、私有效果或已有配方

1. 先查 [Core 标准效果库](../../../../docs/architecture/effect.md#10-标准效果库与候选范围)。多个来源必须共享竞争身份、免疫/反制/识别契约的机制归 Core。已有标准效果直接选用，具体内容决定施加对象、强度、时点和期限；发现新的标准机制或 Core 缺口时先评审。
2. 属于可选复用程序时查公共设施目录；只属于个体业务时构造对应私有 Definition。
3. 区分 `definition.id`（机制）、实例 Ref（具体附着）、group（竞争/续期）、来源和作用域。自定义 ID 用 `{unit-or-branch}/{mechanism}`；实例派生 Hook 用 `@effect/${self.id}/...`，实例级贡献按同样思路命名，共组优先级按真实机制声明。

标准库的源码入口（按职责查实际导出，完整语义仍以领域文档为准）：

| 需要哪类机制 | 从这里找 |
| --- | --- |
| 控制异常、抵抗、免疫、Anti | [abnormal/index.ts](../../../../packages/battle/src/core/effects/abnormal/index.ts) |
| 保护、无敌、不死、禁疗选择等 | [protection/index.ts](../../../../packages/battle/src/core/effects/protection/index.ts) |
| 来源伤害增幅、受击脆弱 | [damage.ts](../../../../packages/battle/src/core/effects/damage.ts) |
| 标准属性竞争效果 | [attribute.ts](../../../../packages/battle/src/core/effects/attribute.ts) |
| 隐匿、迷彩与受选限制 | [visibility.ts](../../../../packages/battle/src/core/effects/visibility.ts) |
| 元素损伤与爆发相关标准效果 | [elemental/](../../../../packages/battle/src/core/effects/elemental/) |
| 起飞 | [liftoff.ts](../../../../packages/battle/src/core/effects/liftoff.ts) |
| 依生命比例计算的属性增益 | [berserk.ts](../../../../packages/battle/src/core/effects/berserk.ts) |

**范例**：[极光 talent.ts](../../../../packages/battle/src/content/operators/defender/duelist/aurora/talent.ts) 组合标准异常 `disarm` 与个体恢复效果，展示标准身份和个体机制的分工。

高频误区：重建同名私有标准效果；用一个字符串代替机制身份、竞争组和实例身份。

## 2. 完整安装输入与私有状态

1. 写 `Definition<State, Host>`：选择实际宿主能力、ID、group 及回调，由 `initialize` 构造合法完整的私有状态，直接提供构造时已可取得的采样事实。
2. 依据机制确定本次施加的来源和作用域。`source` 表达施加来源，`scopes` 声明真实生命周期依赖；需要在来源退场后残留的效果按真实依赖选择。
3. 调用 `install`，明确提供六个 Initial 字段：

```ts
const installed = effects.install(battle, host, definition, {
    source,
    scopes: [activation],
    expiration: effects.duration(durationTicks),
    enabled: true,
    resistable: false,
    durable: false,
});
battle = installed.state;
```

`enabled` 表达启用意图。`resistable` 由施加机制指定，表示本次施加能否被抵抗，安装后固定，与目标当前有无抵抗无关。`durable` 决定普通清洗时是否保留。无来源、依赖或期限时分别传 `null`、空数组或无限期限。

**范例**：[深巡 talent.ts](../../../../packages/battle/src/content/operators/defender/sentry-protector/underflow/talent.ts) 的完整周期 Effect、精确宿主、初始相位、独立来源和六字段安装。

高频误区：已知首采样仍先写无效 null/0 再补写；把无限期或光环子项一律标耐久，或者把来源自动当作依赖。

## 3. 竞争、续期与样本

1. 核实效果是独立并存、同组取强、替换还是续期；无竞争用 `group: null`，需要分区时明确同宿主、同来源或跨来源语义，优先级表达业务优劣。
2. 对 EXTEND，先确定实际机制保留哪些事实：首采样保留型让 Definition/initializer 捕获完整事实；重施刷新型通过合法的精确实例读取和写回更新必要字段，保留规定的周期与来源。
3. 使用精确 Definition 对象恢复私有类型：`effects.get(battle, reference, definition)`；需要刷新的旧实例应使用已配对的稳定定义或机制声明方提供的合法类型守卫。详见 [Effect 类型恢复](../../../../docs/architecture/effect.md#2-definition实例与泛型)。

**范例**：[公共 poison.ts](../../../../packages/battle/src/content/common/effects/poison.ts) 展示首采样、EXTEND 与周期相位；与[奥斯塔备忘](../../../../docs/content/operators/sniper/spreadshooter/aosta.md) 的重施刷新语义对照，按机制选择不同写法。

高频误区：用 ID 排序决定业务优先级；把 EXTEND 首采样当作所有周期效果规则；合并返回旧实例时用新创建的同 ID Definition 断言其私有状态。

## 4. 生效、清理与同步重入

1. `onEnable` 登记实际 Hook、贡献、限制或附着，`onDisable` 使用同一个实例派生 ID 或精确子 Ref 撤销。停用保留实例身份，期限照常[推进](../../../../docs/architecture/effect.md#6-时间推进)。INACTIVE 期间不调用 `onTick`，恢复时也不补发。终结与依赖清理由所属生命周期处理。
2. `onTick` 维护期限之外的业务（如周期相位），依据机制选择首击、周期、期满顺序及缩放；先提交已消费/阶段事实，再发可能同步重入的后继。依赖最新资格时按精确 Ref 重读战斗事实。
3. 光环按入场采样、空间接触、动态资格或独立残留选择配方。接触记忆、普通净化和全量清洗重连按公共目录及 Effect 契约；区域场依据自己的时钟和所属关系。

**范例**：[收割者 recovery.ts](../../../../packages/battle/src/content/operators/guard/reaper/recovery.ts) 展示精确 Effect Ref、实例 Hook ID、启停对称撤销与同步重入；[凯瑟琳装置 effect.ts](../../../../packages/battle/src/content/operators/supporter/artificer/catherine/summons/shield/effect.ts) 可进一步看子屏障依赖的建立与清理。

高频误区：派生 Hook 启停 ID 不一致；按旧对象继续可能已取消的后继；在普通净化后自动重装或借 Unit 入场重播模拟清洗重连。

## 5. 验收

1. 标准竞争/免疫归 L1，公共附着配方归 L2，分支共有行为归 L3，实际个体资格、采样或结束差异归 L4。
2. 每项独立的重要语义选一个最小代表场景。清理或恢复属于该语义时，在同一场景中验证结果。同步更新对应公共设施文档、分支 README 或个体备忘。

**范例**：[公共 aura 测试](../../../../packages/battle/test/content/common/aura.test.js)、[深巡 L4](../../../../packages/battle/test/content/operators/defender/sentry-protector/underflow.test.js)，观察共有附着契约与个体输出的不同验收职责。

高频误区：为字段和竞争组配置逐项加静态矩阵；每增加一种内容配方就扩充 Skill 清单。
