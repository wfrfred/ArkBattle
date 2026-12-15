# 纯烬艾雅法拉

## 支持范围

- `char_1016_agoat2` 普通战斗的合法养成、潜能、普通治疗、双天赋、三技能各十级和 WDM-X／Y 各三级。无专属部署物。数值按[原表候选](../../../../research/evidence/b4-wandering-medic-20261211/tables.json)解析。
- [个人验收](../../../../../packages/battle/test/content/operators/medic/wandering-medic/eyjafjalla-the-hvit-aska.test.js)覆盖氤氲、双弹与脉冲、共享屏障、逐段重选及结束过渡。[分支契约与验收](README.md)覆盖 HP／EP 联合选取、治疗顺序和 WDM-Y 资格。

## 关键机制与依据

- **普通治疗与氤氲**　开始锁定一人，40 帧动作第 12 帧出弹。普通及三技能的每次直接治疗先施加氤氲，再独立结算 HP、EP。精一起首层等待一秒，每秒以最近命中时的攻击力、层数和天赋比例恢复 HP，EP 另乘特性。最多三层，满层重施也更新样本和期限，保留原脉冲相位。见 [Case 87](../../../../research/cases/87-eyjafjalla-elemental-healing-and-shared-barrier.md#天赋与模组)和[事件模板](../../../../research/evidence/b4-wandering-medic-20261211/holder.json)。
- **火山灰疗愈与模组**　精二起范围友军增加生命上限，接收 EP 损伤时先减伤。X（`uniequip_002_agoat2`）强化直接和氤氲的 EP 比例，后续强化第二天赋。Y（`uniequip_003_agoat2`）后续强化氤氲比例和时长。[攻速加成](../../../../../packages/battle/src/content/operators/medic/wandering-medic/eyjafjalla-the-hvit-aska/injury-speed.ts)平时检查固定范围 3-17，S3 的全场效果优先于局部效果，两者只提供一份加成。见[模式与模组配置](../../../../research/evidence/b4-wandering-medic-20261211/prefabs.json)。
- **S1 无声润物**　自动开场 15 帧后常驻加攻，40 帧动作第 13 帧重选至多两人独立发弹。每名范围友军从接触起每秒获得实时攻击力乘 `agoat2_s_1[aura].ep_heal_ratio` 的 EP 回复，忽略禁疗选择，不乘特性、不叠氤氲。见[动作绑定](../../../../research/evidence/b4-wandering-medic-20261211/animation.json)。
- **S2 云霭荫佑**　手动施法 30 帧，第 8 帧对当时选中名单全体治疗。空放也产生来源持有的共享 EP 屏障，按释放时攻击力定额，重施覆盖余额和时限。进出范围随接触更新。天赋优先级 0，屏障 −2000，均在 EP 准入前处理。屏障只吸收正的普通损伤，零值或负值原样传给后续 Hook。恢复期拒收仍消耗已吸收的额度。见[屏障时序](../../../../research/cases/87-eyjafjalla-elemental-healing-and-shared-barrier.md#共享屏障的两条时序)。
- **S3 火山回响**　手动开场 12 帧，扩大第二天赋和 WDM-Y 到全场，仅放大第二天赋。85 帧动作第 8 帧起共五次直接治疗，间隔 6 帧随动画缩放。每段重查全场需求，优先本轮尚未治疗者，再按普通顺序回退。轮次独立记录受者，单段倍率不计入氤氲。到期后 10 帧结束动作中保留全场增益，中断时最迟半秒恢复。见[施法与选择](../../../../research/cases/87-eyjafjalla-elemental-healing-and-shared-barrier.md#三个技能)。

## 取舍与未核实项

- 依据[归档静态证据](../../../../research/evidence/b4-wandering-medic-20261211/README.md)，未使用实机回放。资格按[项目政策](../../../../architecture/semantics.md#已确认的项目政策)每 Tick 更新，明确目标的治疗遵循资源接收契约。S3 全场覆盖限于治疗、天赋与模组，不提供全图视野。
