# 锏（Degenbrecher）

## 支持范围

- `char_4116_blkkgt` 的全部合法养成与潜能，S1–S3 各 1–10 级。支持无模组、SWO-X（`uniequip_002_blkkgt`）和 SWO-Y（`uniequip_003_blkkgt`）各 1–3 阶。
- [剑豪共性](README.md) · [个人验收](../../../../../packages/battle/test/content/operators/guard/swordmaster/degenbrecher.test.js) · [配置与入口](../../../../../packages/battle/src/content/operators/guard/swordmaster/degenbrecher/unit.ts)

## 关键机制与依据

- “天生的武者”在每个目标每笔公式内独立判定，触发时放大防前攻击，对无免疫的敌人施加战栗，按阻挡关系打断接战普攻。活着的传奇随后检查有效战栗，当笔即可获得比例穿透。免疫保留攻击倍率，失手、闪避和抵挡不回滚控制。S2、S3 生效标记将触发率改为 100%。[Case 73](../../../../research/cases/73-sword-levitation-and-tremble.md) · [天赋模板](../../../../research/evidence/b3-swordmaster-20261211/holder.json)
- 纯粹的武力（S1）攻回自动替代，满 SP 且当前攻击结束后切换周围地面范围。40 帧动作在第 14、16 帧各按阻挡优先和仇恨重选，共用命中样本。首段击倒可换人。[技能选择器](../../../../research/evidence/b3-swordmaster-20261211/prefabs.json)
- 无声的嘲笑（S2）攻回手动两充能，须有地面目标。65 帧动作仅第 10 帧向当时名单附着计次效果。安装时被任意来源阻挡取三笔，否则两笔，后续离开范围或换挡不改次数。逐笔为有源近战普通物理请求，`attackHit: null`，目标仍可闪避。[实际能力与计次程序](../../../../research/evidence/b3-swordmaster-20261211/README.md)
- 归于宁静（S3）自回手动，地空门禁，8 帧未支付开场。十斩与三次钩索并行，各自立即开始，按独立间隔逐次重选。十斩优先阻挡，钩索及末击按范围与仇恨选取。仅并行阶段无敌、眩晕免疫及冻结免疫。尾段第 10 帧重选发射强钩。十斩、普通钩索、末击三组分别抽取命中。[行动绑定](../../../../research/evidence/b3-swordmaster-20261211/prefabs.json) · [动画](../../../../research/evidence/b3-swordmaster-20261211/blkkgt-animation.json)
- 每枚钩索瞬达，先发远程物理请求再尝试牵引。前三次倍率为零，仍可触发来源天赋和目标公式，最终输出为零按[资源契约](../../../../architecture/resource.md)拒绝。已在近停范围内不新建失衡。力度 1／2，链接上限 1 秒，力度低于有效重量至少两级时缩至半秒，停止后重新搜索阻挡。[零倍率证据](../../../../research/evidence/b3-swordmaster-20261211/README.md) · [牵引与近停](../../../../research/cases/15-locomotion-native-semantics.md)
- X 二、三级强化第一天赋倍率。Y 二、三级常驻增攻、提高第二天赋穿透。地面合法敌人首次进入有效攻击范围时留下耐久标记并申请 6 秒战栗，重入不刷新。本人阻挡另用独立的可清洗标记补挂。[模组原表](../../../../research/evidence/b3-swordmaster-20261211/tables.json) · [标记模板](../../../../research/evidence/b3-swordmaster-20261211/holder.json)

## 取舍与未核实项

S1、S2 动作按攻速周期缩放。S2 的 0.01 秒间隔按 30 Hz 从附着后的首个效果推进开始，每 Tick 一笔。S3 按 95 帧并行动作与 47 帧尾段计算占用，斩击和钩索次数由能力驱动。S2、S3 结束清普攻冷却。按[项目政策](../../../../architecture/semantics.md)使用二维命中与离散时钟，未核实客户端逐帧轨迹。
