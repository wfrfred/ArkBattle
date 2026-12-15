# 神射手（Deadeye）

## 分支特性与一级模组

- 基础（已实现）：在有效地空候选中按当前防御力升序选一个攻击目标，同防御再按仇恨选择；原表 `character_table.char_302_glaze`、安哲拉普通 Selector 的 `_postFilter=9`。
- DEA-X（已实现）：按伤害输出时的来源与目标间距，将最终伤害乘以线性倍率（距离 1 内无增益，4.5 起达 +15%），不增加 ATK；`uniequip_002_cuttle`、`uniequip_002_fartth` 的 `min_dist/max_dist/damage_scale`，蕾缪安 `uniequip_003_lemuen` 隐藏键 `10_root` 亦列此配置。依据[距离公式补核](../../../../research/evidence/deadeye-distance-20261208/README.md)和[实际输出绑定](../../../../research/cases/79-deadeye-range-ammo-and-bombardment.md)。
- DEA-Y 有[两种回技入口](../../../../research/cases/79-deadeye-range-ammo-and-bombardment.md)。远牙与守林人按来源 HP 伤害已应用且目标仍存活逐笔普通回复 1 SP。蕾缪安在普通模式为目标附加延迟检查，主伤害被取消后仍可能回技。两者都受 SP 恢复限制。

## 共享程序与边界

- [targeting.ts](../../../../../packages/battle/src/content/operators/sniper/deadeye/targeting.ts) 的 `eligible`、`candidates`、`compare` 分离地空受选资格、当前范围与低防排序，个体技能可再筛选或指定目标数；不把低防排序作用到已经发出的锁定弹。
- [module.ts](../../../../../packages/battle/src/content/operators/sniper/deadeye/module.ts) 的 `distanceDamage` 按实际 `DistanceBonus` 参数提供 X 伤害输出 Hook，要求有效在场来源，排除 LOSS；来源离场后不会仅凭缓存 ATK 延续 X。`recoverOnSurvival` 只供已应用伤害触发的 Y 模组使用。

## 已接入干员

- [安哲拉](andreana.md)（X）、[远牙](fartooth.md)（X/Y）、[蕾缪安](lemuen.md)（Y/X）。

## 分支验收

- [L3 · deadeye.test.js](../../../../../packages/battle/test/content/operators/sniper/deadeye/deadeye.test.js)：低 DEF 优先及 X 距离对伤害的影响。
