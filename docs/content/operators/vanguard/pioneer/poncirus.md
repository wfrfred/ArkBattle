# 青枳

## 支持范围

- `char_488_buildr`，S1/S2、驻场天赋与 SOL-X（`uniequip_002_buildr`）全部阶段。
- 尖兵基础阻挡数由属性配置提供，普攻优先自身阻挡目标；SOL-X 阻挡至少一个敌人时攻防倍率增加，不按阻挡数叠加。
- 验收：[尖兵分支](../../../../../packages/battle/test/content/operators/vanguard/pioneer/pioneer.test.js)、[青枳](../../../../../packages/battle/test/content/operators/vanguard/pioneer/poncirus.test.js)。

## 关键机制与依据

- **天赋**：每次登场重新计时，按原表 talent key `1` 的 `interval` 到期后获得一次 MaxHP 加成，未解锁时不安装计时。原生 Talent/1 绑定 `buildr_t_1`，一次触发，不受控制打断。采用普通生命上限变化规则。
- **S1**：随时间回复 SP，自动开启时立即产费。
- **S2**：第一次有效开启立即产费及限时攻防增加；同次在场第二次有效开启仍立即产费，持续时间改为无限，此后每个完整周期再产费。首次结束后清除攻防修正并恢复正常技能回复；入场次数状态归 Skill 私有状态。依据原表 `skchr_buildr_2` 的普通与 `[b]` 参数、技能 Prefab 绑定两阶段能力，以及 [PRTS](https://prts.wiki/w/青枳) 的次数重置说明。
- **SOL-X**：原表 trait override 的 `atk`、`def` 作用于当前实际阻挡关系，动态属性贡献；二、三级升级天赋的 MaxHP 值。

## 取舍与未核实项

- Default 与 S2 的实际攻击能力使用同一物理近战输出和间隔，动画均 38F、释放 15F（30F/s），`_waitForAttackEvent=1`、无独立起手/逃逸时间、缩放上限 1；按既有攻击时序及技能模式切换表达，不复现表现动画。
- S2 有效开启即支付并改变阶段；原生较早的攻击执行 detach 行为与项目统一模式切换的取消/新模式清钟契约存在细微差异。未延伸至特殊外部重部署的状态继承。
