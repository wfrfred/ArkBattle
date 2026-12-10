# 削弱者（Hexer）

## 分支特性与一级模组

- 基础（`underminer`）：普通攻击为法术伤害（已实现；`char_174_slbell` 的 trait）。没有普遍附加减防、脆弱或寒冷等规则，这些由角色声明。
- **UMD-X**：攻击目标获得2秒10%虚弱（降低攻击力，已实现初雪；`uniequip_002_slbell` 的 `atk=-0.1` / `duration=2`，灵知、巫恋、海霓同类）。实际攻击命中附件使用 Core 标准虚弱竞争，而非所有伤害的固定减攻。
- **UMD-Y**：攻击范围存在精英或领袖敌人时，自然技力回复速度+0.25/秒（待支持；`uniequip_003_gnosis` trait 与 `uniequip_002_toledo` 的公示特性，均由隐藏天赋 `10` 给出 `sp_recovery_per_sec`）；范围、位阶资格及实际刷新待核。

## 共享程序与边界

- [trait.ts](../../../../../src/content/operators/supporter/hexer/trait.ts) 的 `moduleHit` 安装限时标准虚弱，参数由实际模组 trait 解析，目标须具有 Offense；最高比例竞争由 Core 处理。
- 当前普通法术攻击在初雪的 [attack.ts](../../../../../src/content/operators/supporter/hexer/pramanix/attack.ts)，锁定 Range 内按仇恨优先的 DEFAULT 地空敌人，普通用追踪弹；普攻和技能的静态攻击方式在构造期选择，共享初雪的输出程序。多目标、技能直接攻击、寒冷及光环为个人机制，不是分支共享入口。
- 后续应区分法术攻击形式、实际名单及 UMD-X 附件资格；UMD-Y 的存在检测属于分支职责，需核实与凝滞师 DEC-X 类机制的范围／位阶差异，再决定足够共享的抽象，不从现有代码推断其绑定。

## 已接入干员

- [初雪](pramanix.md)

## 分支验收

- L3 [削弱者](../../../../../test/content/operators/supporter/hexer/hexer.test.js)：UMD-X 实际命中产生限时虚弱；其他攻击形态及个人减益见初雪验收，UMD-Y 尚无验收。
