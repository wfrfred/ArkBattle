# Effect 编写

领域权威：[Effect](../../../../docs/architecture/effect.md)、[属性](../../../../docs/architecture/attribute.md)、[Lifetime](../../../../docs/architecture/lifetime.md)、[接口约定](../../../../docs/architecture/api-conventions.md)。先查[公共设施目录](../../../../docs/content/common/README.md)以及所属分支 README 的真实配方与验收，不凭模板名称猜测可用机制。

## 1. 选标准效果、私有效果或已有配方

全游戏多个来源必须共用竞争身份、免疫/反制/识别契约，否则跨来源会错误叠加的机制，属于 Core 标准效果（新增/修改先审查）。已有标准效果直接选用，具体内容决定施加目标、强度、时点与期限；不要重建同名私有竞争组。没有强制共享身份的业务才使用私有 Definition 或可选公共配方。

其中 `definition.id` 表达机制身份，实例 Ref 表达具体附着，group 表达竞争/续期策略，来源与作用域各表达不同事实。不能用一个字符串代替其余三种身份。具体自定义 ID 用 `{unit-or-branch}/{mechanism}`；Effect 派生 Hook 用 `@effect/${self.id}/...`，安装和撤销同一实例 ID。实例级贡献也按同样思路命名，真实共组/优先级由组契约决定，不为命名改动改变叠加语义。

## 2. 完整安装输入与私有状态

安装前确定宿主能力、实际来源、期限、依赖和原生资格，再用已配对 Definition/Initial。常见有限附着形式（示意，时长、作用域及属性须按真实机制选择）：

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

- `source` 表达施加来源，不自动等同生命周期依赖；scopes 只声明实际从属关系，用具体 Unit、Effect、Activation 等 Ref。来源离场仍需残留时不虚构依赖。
- `resistable` 依控制抗性契约；`durable` 依已证清洗耐久语义，不把所有常驻被动、Aura 子项标耐久来绕过清洗。`enabled` 是启用意图，不直接决定 ACTIVE。期限用已有构造入口。
- Definition.initialize 构造**合法且完整**的私有状态。构造时已可取得的事实（如首采样威力）直接进入实例，不为这类事实使用无效零值/null 占位后补写；没有该事实确属合法状态时才显式为空。

## 3. 竞争、续期与样本

依机制选择 group 而非默认互斥；无竞争用 `null`。核实竞争是同宿主、同来源还是跨来源，及取强、并存、替换或续期；优先级表达真实业务，不靠 ID 排序碰运气。

对于 EXTEND，已有实例保持相应程序身份和私有状态，期限按标准契约处理。若原生是首采样保留（例如乌啾周期治疗），直接让 Definition/initializer 捕获首次完整样本即可；若原生明确需要重施刷新样本（例如奥斯塔），通过合法精确实例读取/写回更新所需事实，保留规定的周期和来源。不能把前一种的写法一概套到后一种，也不借助未配对的私有状态断言。`effects.get(battle, reference, definition)` 只按精确 Definition 对象恢复私有类型；合并可能返回持有旧 Definition 的实例，新建同 ID 对象不等于其身份。需要刷新旧状态时使用已配对的稳定定义或机制声明方提供的合法类型守卫，见 [Effect 类型恢复](../../../../docs/architecture/effect.md#2-definition实例与泛型)。

## 4. 生效、清理与同步重入

- `onEnable` 登记作用，`onDisable` 成对撤销同一实例的 Hook、贡献、限制和附着；不要在两个回调使用不同的 ID。普通停用/恢复保持实例身份与时钟；结束原因和依赖清理由所属生命周期处理。
- Effect 的 `onTick` 维护它自己的期限外业务（例如周期相位）；不把相位混成世界全局计时，是否首击、缩放、补发、期满先后必须有机制依据。Effect 期限与周期不是天然同一个时钟。
- 完整操作、Hook、伤疗、安装/撤销都可能同步改状态；在后继依赖最新资格时按精确 Ref 重读，先提交已消费/阶段事实，再发可重入的后继，避免重复输出。不为假设状态添加无业务作用的防御见证。
- 光环明确入场采样、空间接触与动态资格的区别；接触/子项记忆、正常净化与全量清洗后的重连查共享目录和 Effect 契约。不能因普通净化自动重装，也不能重播 Unit 入场来伪造重连。独立残留及区域场应按自身时钟和所属关系建模。

## 5. 验收

标准竞争/免疫由 L1；公共附着配方由 L2；分支共有行为由 L3；真实个体资格、采样或结束差异由 L4。单一最小代表场景验证机制核心结果（含实际需要的对称清理/恢复），不堆叠静态组/字段矩阵。更新对应公共设施文档或分支 README/个体备忘，不把本次局部配方加进 Skill 清单。
