# 史尔特尔的余烬与强制撤回

致命结算保留原伤害报告。事件27先竞争一次归零请求，`blockThisHpSet=false`、`dontConsumeWhenUndeadable=true`；已持有有效不死或较早的保护已成功介入时不开始余烬。成功路径触发 `RemoveUndead`，事件82再次查自己为成功消费者，才安装独立 `surtr_t_2[undeadable]` 并结束旧保护。当前部署身份及已开启技能继续；HP 单次从100承受150、原本无其他保护时提交为1，记录实损99，无本次击杀。普通余烬后续持续不死仍限制 LOSS 和负生命容量，显式强制离场另行处理。[归零与不死](11-damage-apply-and-hp-application.md)；[当前模板](../evidence/arts-fighter-20261211/holder.json)。

倒计时对应 `surtr_t_2[withdraw]` 的一次周期到期后运行 `Withdraw(withdrawSource=true,switchToDeadState=true,force=true)`。该节点是强制撤回，返还部署费并按实际牌政策开启再部署冷却；由倒计时触发的撤回没有敌方击杀。不能依赖玩家可撤退门禁或仅用普通死亡/过期移除实现。基础时长精一4、精二8秒，潜3各加1。Y2给此窗 ASPD+20、时间8/9；Y3给 +30、时间9/10。提前主动撤回则按本次实际离场清理余烬时钟，不能在下一次部署再次触发旧后继。[PC 组件](../evidence/arts-fighter-20261211/prefabs.json)；[PRTS](https://prts.wiki/w/史尔特尔#天赋)。

**禁疗有可复查的配置差异。** 原始 `Talents/2` 的 `RemoveUndead` 在撤退计时 Buff 上带 HEAL_FREE(7)、UNDEADABLE(6)。Y2/Y3 的装备替换组件各绑定同名主动能力，撤退计时 Buff 的异常列表为空，仅附加攻速；两种配置走同一个归零后模板，那个模板只添加 UNDEADABLE。原表三个阶段中，仅 Y2、Y3 出现同 `prefabKey=2` 的专属替换。按已登记的同 key 替换和项目 healFree 仅限制选疗政策，基础、X 与 Y1 余烬期间不成为普通治疗目标；Y2/3 的独立装备绑定没有提供该标志，不应仅凭 PRTS 跨模组通用备注在装备程序中补写。此结论只覆盖已选普通静态绑定，未做实机同名能力分派实验。即使能被治疗，倒计时照常撤退。[选中部件与宿主](../evidence/arts-fighter-20261211/equip-bindings.json)；[原表候选与 prefabKey](06-talent-lifecycle-and-model.md)；[禁疗的既有项目政策](../../architecture/resource.md)。
