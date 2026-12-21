# 架构文档

本目录描述当前设计与支持边界；[Research](../research/00-INDEX.md)保存原生依据和实际使用例。阅读顺序是[总体架构](ARCHITECTURE.md) → 所属领域 → 需要时查公共协议。测试从[语义验收](verification.md)导出，不按接口或历史用例逐项保留。

## 公共契约

| 文档 | 权威说明 |
| --- | --- |
| [总体架构](ARCHITECTURE.md) | 项目分层、状态层级、Tick 顺序、外部驱动边界 |
| [卫戍协议](../../packages/stronghold/README.md) | 对局规则与战斗包、表现包及应用之间的职责边界 |
| [函数式内核](functional-core.md) | 不可变版本、同步重入、明确采样与最新事实、执行责任 |
| [接口约定](api-conventions.md) | 命名、Typed Ref、类型恢复、Query、Change 与写回 |
| [Attribute](attribute.md) | 数值底值、有效贡献、当前范围与领域后继 |
| [Hook](hook.md) | 类型化 Key、登记、优先级、固定候选与逐项读取 |
| [Hook 优先级索引](hook-priorities.md) | 按 Key 查非零登记、同轮先后关系、原生依据和项目取舍 |
| [Lifetime](lifetime.md) | 依赖图、Prepare／Finalize 与延后操作 |
| [Resource](resource.md) | 四种伤疗的 Formula／Output／Apply、Pending、排除／豁免、死亡归属 |
| [Event](event.md) | UI 瞬时事实及其与业务结算的边界 |
| [语义验收](verification.md) | 必要结果、代表场景和集中测试归属 |

## 领域

| 领域 | 文档 |
| --- | --- |
| Unit 构造与能力装配 | [Capability](capability.md) |
| HP／负生命、EP／Burst | [Vitality](vitality.md)、[Elemental](elemental.md) |
| 行动、技能、附着实例、弹道 | [Action](action.md)、[Skill](skill.md)、[Effect](effect.md)、[Projectile](projectile.md) |
| 目标资格与选择、暂时消失 | [Targeting／Targetable](targeting.md)、[Presence](presence.md) |
| 战场、几何与空间查询 | [Battlefield](battlefield.md)、[Geometry](geometry.md)、[Spatial](spatial.md) |
| 寻路、路线与运动 | [Navigation／Route／Locomotion](navigation.md) |
| 阻挡、占格、部署 | [Blocking](blocking.md)、[Occupancy](occupancy.md)、[Deployment](deployment.md) |
| 出兵与等待、个体结算计数、关卡生命值、地形与非空间机制 | [Schedule](schedule.md)、[Statistics](statistics.md)、[Life Points](life-points.md)、[Terrain](terrain.md) |
| 静态资料、具体行为接入与关卡转换 | [Data](data.md)、[Content](content.md)、[Level](level.md) |
| 战斗内容构建、按需加载与版本匹配 | [内容构建](build.md) |
| 当前支持与真实缺口 | [战术机制支持边界](semantics.md)、[核心契约缺口总账](gaps.md) |

已确认的领域契约与支持边界在各专题维护；[Content 公共配方](../content/common/README.md)及子职业备忘记录共享内容行为，不另维护一套领域协议。原生问题及证据见[研究入口](../research/00-INDEX.md)。

每项语义只在所属文档维护完整说明，其他位置链接引用。领域文档保留职责、重要状态、业务顺序、可观察边界和依据；不复制导出清单、通用协议或废弃设计。调查不足和未实现需求必须可见，不能用已有实现或测试互相证明已经完整。
