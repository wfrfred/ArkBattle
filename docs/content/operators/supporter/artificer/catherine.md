# 凯瑟琳

## 支持范围

- `char_4162_cathy`，S1、S2、天赋及 CRA-X（`uniequip_002_cathy`）三阶段；专属防护单元 `token_10041_cathy_catsld`。普攻与 S1 均为普通近战物理攻击，45F／释放 15F，按攻速缩放、最大时长不超过原动画。
- 验收：[工匠共享供给](../../../../../packages/battle/test/content/operators/supporter/artificer/artificer.test.js)、[凯瑟琳](../../../../../packages/battle/test/content/operators/supporter/artificer/catherine.test.js)。

## 关键机制与依据

- **装置供给**：与[罗比菈塔](roberta.md)共享有限 DEFAULT 卡供给配方。主人入场按初始量覆盖库存，离场清理关联装置。原牌保留余量，三种选卡查询均拒绝，普通部署也被禁止。装置普通占格、全部位、需朝向、不占部署人数、部署起冷却、不返费、无敌禁疗。防护单元无自然期限，不会自行补货。依据 [Case 24](../../../../research/cases/24-deployment-cost-and-supply.md) 及[装置屏障证据](../../../../research/evidence/artificer-barrier-20261209/README.md)。
- **防护单元**：朝向接触同阵营 DEFAULT 普通八职业干员，排除 TOKEN／TRAP；不要求近战根格，高台也可。父项 `catsld_t_1` 同名 DEFAULT 先到竞争，仅启用父项拥有标准 barrier 子项。子屏障初始取对应主人实时 MAX_HP ×比例，零盾不结束；断开接触销毁，候补接替与重新接触均按当时属性重新满盾。依据[装置屏障证据](../../../../research/evidence/artificer-barrier-20261209/README.md)。
- **补盾**：进入正常 HP 伤害接收的尝试（含取消、完全挡住）重设恢复时钟，不要求实扣；LOSS 不耗盾也不重设。首次约伤判后 6 秒（5+1），随后每 1 秒；每次取主人当下 MAX_HP ×恢复比并限制到该次上限。普通伤害分类、固定量与抵挡许可由[标准屏障](../../../../architecture/effect.md#标准伤判效果)和 [Case 38](../../../../research/cases/38-damage-classification-and-permissions.md) 约定。
- **S1**（`skchr_cathy_1`）：被动无 SP，自身恒定 ATK／DEF 提升；全域每 0.2 秒重新判定队友的防护单元有效父项及正额度子盾，非任意 barrier。破盾后撤销，恢复后再施加，同名增益不叠。依据实际 `cathy_s_1[attr]`、`catsld_t_1[shield_mark]` 绑定。
- **S2**（`skchr_cathy_2`）：13F startup 后付费并生效，停攻、取消旧轮及重置攻击间隔，提升 MAX_HP／DEF，增血按既有最大生命比例调整。全域每 0.1 秒发现有效装置屏障（包括零盾及后来接触），逐目标每 1 秒直接补盾，不等待受击静默；仅对应主人技能期间的普通补盾暂停输出，时钟照常推进／重设。结束恢复普通路径而非立即缩量或回收补货。依据[装置屏障证据](../../../../research/evidence/artificer-barrier-20261209/README.md)、`overwrite_ratio`、`interval`。
- **CRA-X**：共用按装置 ID 解析的 tokenAttributeBlackboard 降费、增库存限额（不重复使用特性 cnt）；原表隐藏主人 TALENT_DATA_ONLY 使各阶实际初始库存 4，在场限额仍为 2，二/三级替换 isToken 装置天赋比例，初始及补盾量也受主人模组 MAX_HP 影响。

## 取舍与未核实项

- [PRTS](https://prts.wiki/w/凯瑟琳) 描述实时盾量上限；实际绑定仅证初始化／补盾重新采样并 clamp。本项目按后者，主人 MAX_HP 下降时，已有盾量可保留至下次补盾才缩回；首补不追客户端同帧差异。普通初始零伤害的 Apply 拒绝沿用现有契约。
- 重入清除装置牌冷却沿用[分支约定](README.md)，原生时序未核实。不模拟卡牌 UI。未绑定的 `cathy_s_2[recycle]` 不实现。多同名主人时技能全域不按所有者过滤，只有对应主人的普通恢复被抑制；未复现实机罕见重叠 S2 或 XLua 覆盖。
