# 剑豪（Swordmaster）

## 分支特性与一级模组

- 已接入[艾丽妮](irene.md)与[锏](degenbrecher.md)的普通战斗。两人是低地近卫，阻挡 2，基础攻击间隔 1.3 秒，基础范围 `1-1`。按自身阻挡优先、有效攻击范围内普通地面敌人的仇恨顺序选取一名。艾丽妮的普攻取输入目标，锏用自身选择器，两者均在启动时锁定，死亡不补选。[原表](../../../../research/evidence/b3-swordmaster-20261211/tables.json) · [实际能力](../../../../research/evidence/b3-swordmaster-20261211/prefabs.json)
- 一轮两笔近战普通物理攻击，首段 RELEASE、次段 OUTPUT。两笔共享来源命中样本，逐笔读取攻击力、天赋、穿透及接收资格，合格的攻击回复每轮只触发一次。普攻原长 39 帧，艾丽妮 14／17 帧、锏 12／20 帧，随攻击周期缩放，最小系数 0.1、无上限。[Case 73](../../../../research/cases/73-sword-levitation-and-tremble.md) · [行动时序](../../../../architecture/action.md)
- SWO-X 在来源输出阶段将合格伤害乘以 `damage_scale`。独立技能攻击按技能来源识别，替代攻击和锏 S2 的 `blkkgt_s2_dot` 要求本人处于技能窗口。普通攻击不享受增幅。SWO-Y 常驻 `def_penetrate_fixed`，先减固定防御再计算天赋比例穿透。[实际模板](../../../../research/evidence/b3-swordmaster-20261211/holder.json) · [伤害公式](../../../../architecture/resource.md)

## 共享程序与边界

- [attack.ts](../../../../../packages/battle/src/content/operators/guard/swordmaster/attack.ts) 提供双帧时序、普攻行为和完整普攻。两名干员 S1 都使用[公共替代攻击](../../../common/README.md)，各自负责强化轮选敌与输出。
- [cast.ts](../../../../../packages/battle/src/content/operators/guard/swordmaster/cast.ts) 绑定手动施法与本次激活。开始施法时取消当前普攻，激活结束时只取消本次施法。锏 S2、S3 和艾丽妮 S3 在结束时另行调用 `clearNormalCooldown`，艾丽妮 S2 保留原普攻冷却。技能名单、附着、命中样本和弹体由个人技能管理。
- [module.ts](../../../../../packages/battle/src/content/operators/guard/swordmaster/module.ts) 解析一级模组黑板并登记 X／Y 效果。技能请求携带分支内的来源资格，避免把同一技能期间的其他来源输出算入增伤。二、三级天赋升级和模式限制见个人备忘。

## 分支验收

[L3 场景](../../../../../packages/battle/test/content/operators/guard/swordmaster/swordmaster.test.js) 验收双帧锁定、共用命中、单次攻回、X 防后乘区和 Y 固定穿透顺序。当前仅核实上述两名干员，其他剑豪的锁定策略与模组绑定待逐人核实。
