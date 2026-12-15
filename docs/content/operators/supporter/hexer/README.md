# 削弱者（Hexer）

## 分支特性与一级模组

- 普攻以常规仇恨锁定攻击范围内 DEFAULT 地空敌人，发射追踪弹造成法术伤害。初雪与灵知的弹速、时序、目标上限及命中附件各自配置。寒冷、脆弱和减防由天赋或技能提供。
- **UMD-X** 的 `atk`、`duration` 给出 10% 虚弱、2 秒。初雪在实际命中时附加，灵知按 `ON_OUTPUT_DAMAGE` 监听来源出伤，包括技能直击。两者使用同一标准虚弱，最高比例生效。
- **UMD-Y** 由隐藏天赋 10 的 `sp_recovery_per_sec` 提供。灵知攻击范围内每个合法地空精英或领袖建立独立接触，向来源贡献自然技力回复速度 +0.25/s。贡献同组覆盖，最后一份接触解除时撤销。德·托莱多原表同类，未核对其专属组件。
- 依据见[初雪](pramanix.md)、[Case 100](../../../../research/cases/100-gnosis-cold-freeze-and-fragility.md) 和[灵知实际组件](../../../../research/evidence/b6-hexer-20261211/prefabs.json)。UMD-Y 使用 AdvancedEnemyValidator 和范围接触，区别于凝滞师 DEC-X 的格子计数。

## 共享程序与边界

- [attack.ts](../../../../../packages/battle/src/content/operators/supporter/hexer/attack.ts) 提供普通选敌、未封装普攻、追踪弹和直击。每轮保留命中样本，按已锁名单逐项检查执行和接收资格，附件先于法伤。弹道使用 `tracking.standard`，可由替代攻击跟踪在途身份；注销来源用发射时攻击力。
- [aura.ts](../../../../../packages/battle/src/content/operators/supporter/hexer/aura.ts) 的 `enemyAura` 复用普通范围接触，具体资格与附着由消费者指定。[trait.ts](../../../../../packages/battle/src/content/operators/supporter/hexer/trait.ts) 提供 UMD-X 的 `moduleHit`、`moduleOutput` 和 UMD-Y 的 `recoveryField`。
- 初雪的技能模式、血线判断、概率寒冷，灵知的额外索敌优先级、冷冻交互及终结时序均由个人程序负责。

## 已接入干员

- [初雪](pramanix.md)
- [灵知](gnosis.md)

## 分支验收

[L3 削弱者](../../../../../packages/battle/test/content/operators/supporter/hexer/hexer.test.js) 验证 UMD-X 实际命中的限时虚弱及 UMD-Y 多目标覆盖与退出。个人名单和技能接续分别见各自备忘。
