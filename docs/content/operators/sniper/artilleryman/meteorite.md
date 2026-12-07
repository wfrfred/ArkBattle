# 陨星

## 支持范围

- 两个常规技能、精英天赋及 ART-Y `uniequip_002_meteo` 全阶段。普通高台部署／返费。

## 关键机制与依据

- [PRTS](https://prts.wiki/w/陨星)：普通炮弹溅射半径1，S1 强化攻击半径2，S2 主动攻击优先空中对象；普通攻击不附加该对空排序。S1 在下一次实际攻击机会时激活：技能阶段和玩家命令不独立启动，预检存在可攻击目标后完成常规 Activation，再按生效后的战场锁定目标，使用与普通攻击相同的行动槽、攻击冷却和释放时序；本轮结束／中断时收尾对应 Activation。S2 需要至少一个目标。
- 天赋按一次攻击或技能施放抽样，成功时当次攻击直接乘算项增加60%，整枚爆炸共享结果；ART-Y 固定防穿使用 `def_penetrate_fixed`，而非改变敌人实际防御力。来源注销后，普通弹道按缓存攻击力结算，不再携带来源固定穿防（[Case 18](../../../../research/cases/18-projectile-source-and-target-lifecycles.md) 的普通弹道契约；尚未单独核实陨星专属 Prefab）。数值来自 `character_table.json`、`skill_table.json`、`battle_equip_table.json`。
- [玩家机制测试](https://www.reddit.com/r/arknights/comments/ritmx0/) 报告 S2 溅射半径1，命中时先减防再伤害，普通与 S1 的弹道在主目标死亡后仍溅射，S2 主目标死亡时无输出。本实现依该报告组织具体 Content 程序；2026-12-08 已补核 S2 的真实发射和逻辑弹道配置，相关结论不推广为所有群攻技能的共用契约。
- 技能二使用独立施法 Action。原生 `waitForProjectileInvalid=1` 且清理未豁免，正常结束须同时满足已采样的施法时间预算到期与本轮炮弹失效；期间维持技能占位及 SP 阻回，结束后普通攻击可重新启动。施法取消清理该轮发射的实际炮弹，不清理此前的普通炮弹。普通停止清理或超时只对仍存活的锁定目标尝试保底命中（包括减防与伤害），不产生到达溅射；被消除则不尝试此保底。依据：[S2 施法与清弹补核](../../../../research/evidence/meteorite-s2-lifecycle-20261208/README.md)、[Case 17](../../../../research/cases/17-projectile-stop-and-termination.md)。S2 减防采用同名 DEFAULT 覆盖组，持续10秒，不因施法者退场而撤销。
- 现有 Spine `char_219_meteo/front/char_219_meteo.skel` 中 Attack 原长29/30秒、OnAttack 为8/30秒；Skill 原长31/30秒、OnAttack 为12/30秒。

## 取舍与未核实项

- 维持二维命中圆和 30Hz 模型。S2 飞行时间影响施法占位；已核实普通、S1、S2 的逻辑弹道 Prefab 均配置速度 8、无抵达后延迟，因此三种炮弹共享该速度。普通与 S1 仍不依赖本轮施法寿命。实际 `skchr_meteo_2` 的 activeBuffs 定义 `meteo_s_2`，disableOverride=false、overrideKey 为空、overrideType 为 0；按现有同名覆盖组实现，不额外按来源拆组叠加。正常编队同名唯一，常规 SP 恢复下10秒减防短于技能间隔。
