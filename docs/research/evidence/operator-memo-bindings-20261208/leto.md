# leto · 既有组件定位摘录

来源：原[内容备忘](../../../content/operators/guard/lord/leto.md)（`a68af5e5`）。保留该版本已经记录的组件、配置和值，不代表本次重新读取原始资产。

- 工作区配套模型 `char_194_leto` 的 Spine 3.8 动画事件：普通 Attack 39F/10F，Combat 39F/14F，Skill_2 39F/14F（总长/释放）。本机 `char_194_leto.6cc4b3.ab` 的 S2 Mode 同时声明 Combat 和 Attack，两者皆使用 Skill_2 动画、选择两个目标；有自身阻挡目标时使用 Combat 直接结算，否则使用独立 `projectile_chr_leto_s2`。本机该 Bundle 的 Default 与 S2 各自近、远攻击 Ability 的 `_maxAnimScale` 均为 -1，均不设动画上限；未发现单独的 `_minAnimScale` 字段，下限沿用项目统一基线。模式切换清理旧行动及即将使用的独立 Action 冷却。领主共享准备阶段一次确定目标、近远途径及本轮时序。普通弹速沿用领主基线，弹道使用现有追踪模型，不复刻挂点。
