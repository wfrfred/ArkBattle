# 炮手（Artilleryman）

## 分支特性与一级模组

- 基础：普通攻击锁定范围内一个地空敌人，以实际炮弹落点向附近敌人结算群体物伤，溅射并不局限于本体射程；已实现。原表 `character_table.char_118_yuki`、空爆实际弹道及 [Case 33 §4.6](../../../../research/cases/33-targeting-and-targetable-pipeline.md)。普通溅射半径 1，普通弹道在来源离场后仍可按落点搜索；攻击力和来源增益的保留另遵循 [Case 18](../../../../research/cases/18-projectile-source-and-target-lifecycles.md)。
- ART-X（待支持）：以目标是否被阻挡决定攻击力倍率 1.1（`uniequip_002_sesa.atk_scale`、`uniequip_003_phenxi`）；W 的 `uniequip_002_cqbw` 另含 token 的特性倍率配置。具体阻挡取样阶段、主击／溅射／个体专属装置的适用路径待核。
- ART-Y（已实现）：物理伤害计算时固定穿防 100（`uniequip_002_meteo`、`uniequip_002_bdhkgt.def_penetrate_fixed`），不改变目标防御属性；来源无效后不再读取其穿透属性。

## 共享程序与边界

- [targeting.ts](../../../../../src/content/operators/sniper/artilleryman/targeting.ts)：`attackCandidates` 提供普通攻击候选，`selectTargets` 按仇恨取一个目标，陨星 S2 自行对候选按空中优先、再按仇恨排序；`blastTargets` 独立查询落点圆域，溅射忽略迷彩而非一概忽略受选资格，可加入有效主目标；`NORMAL_SPLASH_RADIUS` 为普通半径。
- [projectile.ts](../../../../../src/content/operators/sniper/artilleryman/projectile.ts)：`splashTargets` 根据追踪弹道的当前锁定目标位置或末次目的地查溅射候选，来源失效时用发射样本提供选敌身份；`damageTargets` 按名单顺序重新检查 HP 接收资格，`damageTarget` 结算单个目标，按当前来源计算 ATK、来源失效则使用发射快照且无来源身份；倍率及攻击轮特殊 ATK 采样由具体内容指定。
- [module.ts](../../../../../src/content/operators/sniper/artilleryman/module.ts) 的 `fixedDefensePenetration` 在 Unit 入场时登记 Y 来源固定物穿属性加算贡献。具体炮弹速度、半径、对主目标存活的要求、正常停止保底和消除行为由实际模式绑定：陨星普通/S1 仅抵达溅射，S2 要求存活主目标，抵达溅射、显式停止/超时只伤主目标，并在逐个目标结算前减防；截云普通/S1 抵达溅射、非消除的停止尝试主目标保底。不能将任一终止策略推广到整个分支；X 的个体绑定尚待证。

## 已接入干员

- [陨星](meteorite.md)（Y）、[截云](jieyun.md)（Y）。

## 分支验收

- [L3 · artilleryman.test.js](../../../../../test/content/operators/sniper/artilleryman/artilleryman.test.js)：普通炮弹退场后保留缓存 ATK，但不继承 Y 穿防；具体炮弹及各技能的溅射行为另见单干员验收。
