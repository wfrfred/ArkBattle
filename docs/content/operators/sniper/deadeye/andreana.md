# 安哲拉

## 支持范围

- `char_218_cuttle`：普通攻击、S1/S2、天赋与 `uniequip_002_cuttle`（DEA-X）三个阶段；S1 为普通攻击力强化。编队天赋通过 `talent.ts` 的 `createRosterEffects(parameters)` 与 Card 一并加入 Battle Input。
- 验收：[安哲拉测试](../../../../../packages/battle/test/content/operators/sniper/deadeye/andreana.test.js)、[神射手分支](../../../../../packages/battle/test/content/operators/sniper/deadeye/deadeye.test.js)。

## 关键机制与依据

- **分支·神射手与 DEA-X**：范围内低防御优先，同防御按仇恨；DEA-X 在伤害输出阶段按命中时两者距离线性提升伤害，使用原表 `min_dist`、`max_dist`、`damage_scale`，不改变选敌或 ATK。依据普通攻击选择器 `_postFilter=9`、`cuttle_e_trait` 的 `ON_OUTPUT_DAMAGE/DamageScaleBaseOnDistance` 与[距离公式补核](../../../../research/evidence/deadeye-distance-20261208/README.md)、[PRTS 安哲拉](https://prts.wiki/w/安哲拉)。
- **天赋·深海直觉**：安哲拉无须部署。通过[编队加成](../../../../../packages/battle/src/content/operators/common/roster.ts)为友方深海猎人干员牌登记攻速加成，包括自身和后加入的牌，排除 TOKEN 与 TRAP。场下查询和正式部署都在单位初始化时取得加成，来源停用时撤销牌上登记和在场加成。模组升级更新攻速数值。依据 `Talents/1` DeckBuffAbility（PathID `4132339965133152851`，`filterTag=abyssal`），沿用项目无宿主编队初始效果。
- **S2·阻滞射击战术**：切换攻击形态，攻击力强化，选敌时排除当前 HP 比例低于 50% 的单位（等于一半可选），命中施加独立移速乘区减速；已锁定弹道不因 HP 后续降到一半以下而失效。技能到期切回普攻。依据 S2 Selector PathID `4557833005520478803` 的 `_filterMinHp=1`、`_minHpRatio=0.5`、`cuttle_s_2[debuff]` 及原表 `skchr_cuttle_2`。

## 取舍与未核实项

- 本机 `charpack/char_218_cuttle.b187cd.ab` 两模式攻击能力 PathID `-4921553890148130221`／`196429802260619859`，均为攻速周期、等待攻击事件、最大缩放 1，Attack／Skill2_Loop 均 50F/21F；两弹道速度 15 格/s、寿命 7s，均锁定单目标。切换按项目模式重启策略；`BasicSkill.PlayBeginAnimation` 等待 `Skill2_Begin` 的原长 20F／配置播放倍率 2，即 10 Tick（`_waitForCasting=0`，不额外等待攻击事件），见[技能开场证据](../../../../research/evidence/skill-begin-20261208/README.md)，开场结束才安装增益，保留完整技能持续期；不清理已发出的普通或技能弹道。
- 与项目其他追踪弹道统一，来源退场按缓存攻击力结算，不保留来源独立的 DEA-X 输出 Hook。
