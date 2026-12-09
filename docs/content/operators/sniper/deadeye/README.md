# 神射手（Deadeye）

## 分支特性与一级模组

- 基础（已实现）：在有效地空候选中按当前防御力升序选一个攻击目标，同防御再按仇恨选择；原表 `character_table.char_302_glaze`、安哲拉普通 Selector 的 `_postFilter=9`。
- DEA-X（已实现）：按伤害输出时的来源与目标间距，将最终伤害乘以线性倍率（距离 1 内无增益，4.5 起达 +15%），不增加 ATK；`uniequip_002_cuttle`、`uniequip_002_fartth` 的 `min_dist/max_dist/damage_scale`，蕾缪安 `uniequip_003_lemuen` 隐藏键 `10_root` 亦列此配置。依据[距离公式补核](../../../../research/evidence/deadeye-distance-20261208/README.md)；后者实际输出绑定未接入。
- DEA-Y（待支持）：攻击目标未被击倒时额外回复自身 1 SP（`uniequip_002_milu.sp` 等），需核实未击倒的判断时点、同轮多个输出与技能的触发资格及恢复条件，不能据字面直接绑定到任意非致死 HP 变动。

## 共享程序与边界

- [targeting.ts](../../../../../src/content/operators/sniper/deadeye/targeting.ts) 的 `candidates`、`compare` 分离基础受选资格及低防优先排序，个体技能可再筛选或指定目标数；不把低防排序作用到已经发出的锁定弹。
- [module.ts](../../../../../src/content/operators/sniper/deadeye/module.ts) 的 `distanceDamage` 按实际 `DistanceBonus` 参数提供 X 伤害输出 Hook，要求有效在场来源，排除 LOSS；来源离场后不会仅凭缓存 ATK 延续 X。具体技能射程、弹道与其他输出绑定依实际角色；Y 待独立机制证据。

## 已接入干员

- [安哲拉](andreana.md)（X）。

## 分支验收

- [L3 · deadeye.test.js](../../../../../test/content/operators/sniper/deadeye/deadeye.test.js)：低 DEF 优先及 X 距离对伤害的影响。
