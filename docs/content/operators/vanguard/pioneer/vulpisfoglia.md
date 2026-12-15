# 忍冬

## 支持范围

- 尖兵 `char_4026_vulpis`（Vulpisfoglia）：S1／S2／S3、两天赋、SOL-X（`uniequip_002_vulpis`）与 SOL-Y（`uniequip_003_vulpis`）各三级，数值随固定原表。无专属召唤物、地雷或装置。
- 验收：[忍冬](../../../../../packages/battle/test/content/operators/vanguard/pioneer/vulpisfoglia.test.js)、[尖兵分支](README.md)。

## 关键机制与依据

- **追凶**：每个目标、每次部署的来源独立；首次输出也触发额外法伤，10 秒窗口不续期，到期才生成非首次标记。来源离场结束计时与标记；标记与计时为独立同源 Effect。实际 ON_OUTPUT_MODIFIER 同步执行 ARTS/ADDITION/NONE，排除附加伤害递归，保留实际来源、目标与击杀归属；同当前请求传播命中样本，独立请求的 null 不再抽样。有源无缓存路径经完整来源／目标公式，附伤先于主笔结算，先致死时沿既有 Calculate 资格。依据 [Case27](../../../../research/cases/27-attack-additions-and-damage-events.md)、[Case38](../../../../research/cases/38-damage-classification-and-permissions.md) 及 [C2 实际上下文与公式证据](../../../../research/evidence/pioneer-context-20261211/README.md#忍冬同步附伤-c2-与公式许可)。SOL-X 二、三级更新该倍率。
- **蓄势**：驻场自然 DP 回复速度修正，Y 模组升级倍率；入场或最后受到普通 HP 伤害后等待 4 秒，之后按实时 MaxHP 连续回复固定比例（潜能增强），下一次已应用普通伤害重置，不把取消、LOSS、EP 或主动产费算入。回复是持续资源属性，不是整秒治疗。实际 Talent/2 与 Holder 的 ModifyCostIncreaseTime、HP_RECOVERY_PER_SEC_BY_MAX_HP_RATIO。
- **S1 小施惩戒**：三充能强力击，每实际强化攻击起轮一次 DP（费用附件 ON_CAST_START=2）；前置独立 NORMAL/NONE 法伤与主物伤共享同一攻击轮命中，均运行正常公式且可分别触发追凶，非改变主伤害类型。普通／强化动画基础 45F，释放15F／17F。
- **S2 坠刃拷问**：双充能独立施法（固定36F/3F，主输出 NORMAL/MELEE 法伤），即使无目标也能正常产费；在技能范围内选择最多6名地空敌人，不补区域外阻挡目标。附着先查询标准 `isSluggish`，再挂停顿；仅施加前有效停顿成立时另挂可抵抗眩晕。依据实际 selector、Holder `vulpis_s_2`，以及 [Case19](../../../../research/cases/19-effect-selection-and-immunity.md) 的停顿覆盖。
- **S3 隐狐之艺**：开场后产费、范围与攻击力提升，攻击开始前按实际技能剩余时间比采样攻速，而非每 Tick 重算；按当前阻挡容量限制多目标（最少1），优先实际阻挡再范围补选，每次攻击附短眩晕。10 秒期间实际击杀（包括追凶）后，技能结束生成条件迷彩，下一次 S3 清除。原生 S3 动作 detach=false，已启动攻击不因技能结束强行取消；恢复正常攻击选择与属性，跨期击杀不记作技能期间。真实 45F/25F，开场前／后3F/4F。
- **模组**：SOL-X 复用尖兵阻挡攻防。SOL-Y 复用首次部署最终价优惠，Y2/3 按 Card 成功部署历史判定首次部署，获得独立条件迷彩，任意技能开启即结束。
- **条件迷彩**：S3 与 SOL-Y 各自从安装的下一帧起，每累计 15 个生效 Tick 检查一次实际阻挡。未阻挡时补上标准迷彩，反隐照常生效。阻挡、父效果停用或结束时只撤销自身迷彩。安装子项期间若父效果停用，即使同步恢复也撤销本次安装。停用暂停计数，恢复后沿用原进度，到下一次检查才补装。

## 原生边界与取舍

- 追凶完成标记：原生 marker 描述符 `isDurableBuff=false`，公开资料明确窗口在清洗后可再次触发而完成标记保留。项目按已裁决可观察边界，将 timer 标为非耐久，仅自然到期创建耐久 mark 并绑定来源寿命；不将其解释为原生耐久字段同值。无卡预置不冒充 Y 首次正常部署。
- 同步附伤命中及来源公式均以本次 C2 的实际 native fallback 为据（不从 NORMAL/ADDITION/NONE 或 _emitSourceOnCalculateDamage=false 推断），不推广其它未核实节点与运行时 XLua。前后方向开场差异按项目二维 30Hz 取 4F；迷彩按真实0.5秒采样。无效 Holder 残留 `vulpis_e_003_t_2[atk_after_camouflage]` 未被实际模组绑定，不加入额外攻击力。
- 具体资料：[PRTS 忍冬](https://prts.wiki/w/Vulpisfoglia)、固定原表 `character/skill/battle_equip/uniequip/range_table`，实际 charpack `char_4026_vulpis.e74109.ab`、skill/equip holder；本批通用证据归档见 [pioneer-context](../../../../research/evidence/pioneer-context-20261211/README.md)。
