# 烈夏

## 支持范围

- 接入两个技能、天赋、`uniequip_002_leto` 三阶段及标准编队装配。普通领主远程攻击可对空，有 0.8 攻击倍率；近战优先攻击自身阻挡的目标。
- S1 增加攻击力和攻速；S2 额外攻击一个目标且取消远攻倍率惩罚；使用现有 Skill 和 Action/Projectile 运行链。

## 关键机制与依据

- 天赋作用于所有在场乌萨斯学生自治团干员（原表 GroupTag `student`），包括自己及技能期间新部署的干员。本次 Activation 结束或来源退场同步清理其攻速贡献，不延长被触发干员自身的技能时间。
- S2 按当前候选发动自治团技能，仍进行通常的 SP、技能占用、限制和内容自有资格检查；不是填满 SP 或强行绕过启动许可。已在持续中的技能不会重开。依据 [PRTS](https://prts.wiki/w/烈夏#技能) 与固定表 `buff_template_data.json` 的 `leto_s_2`、`leto_s_2[filter_tag]`、`leto_t_1[filter_tag]`。
- LOR-Y 的共享一级特性由领主分支 `module.ts` 装配，原生追加特性实际上由隐藏天赋键 `10` 提供。原表 `leto_e_002_tr` 模板固定查询范围 `3-12`、格子判定、通过 `cnt` 控制敌人数（2）；原生每 0.1 秒更新 +12 攻速，独立于技能期间天赋。与波登可 DEC-X 共用 `presentEnemy` 资格并分别组合根格查询：统计在场、敌方阵营且为 Enemy 类的存活单位，不检查普通攻击资格或碰撞体。原生格子判定不检查消失标志，项目明确排除逻辑不在场的敌人。依据 [CheckHasEnemyInRange 补核](../../../../research/evidence/enemy-in-range-20261206/README.md)。项目在每个 Effect Tick 判定当前资格，不复刻原生查询节流及多根格敌人。
- 工作区配套模型 `char_194_leto` 的 Spine 3.8 动画事件：普通 Attack 39F/10F，Combat 39F/14F，Skill_2 39F/14F（总长/释放）。本机 `char_194_leto.6cc4b3.ab` 的 S2 Mode 同时声明 Combat 和 Attack，两者皆使用 Skill_2 动画、选择两个目标；有自身阻挡目标时使用 Combat 直接结算，否则使用独立 `projectile_chr_leto_s2`。本机该 Bundle 的 Default 与 S2 各自近、远攻击 Ability 的 `_maxAnimScale` 均为 -1，均不设动画上限；未发现单独的 `_minAnimScale` 字段，下限沿用项目统一基线。模式切换清理旧行动及即将使用的独立 Action 冷却。领主共享准备阶段一次确定目标、近远途径及本轮时序。普通弹速沿用领主基线，弹道使用现有追踪模型，不复刻挂点。

## 取舍与未核实项

- 沿用项目引擎基线，支持边界及本次机制依据见上文。
