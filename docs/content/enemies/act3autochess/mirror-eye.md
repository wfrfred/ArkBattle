# 假想敌：镜眼

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act3autochess/mirror-eye/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act3autochess/mirror-eye/unit.ts)支持 [`enemy_9039_acrefm` 等级 0](../../../research/evidence/enemy-e1-c-20261211/tables.json#L5646) 的步行配置。卫戍协议 V3_1_1 非教学配置的[折射池](../../../research/evidence/enemy-e1-c-20261211/tables.json#L6082)包含镜眼。[随队的镜波与深池方阵指挥官](../../../research/evidence/enemy-e1-c-20261211/tables.json#L6152)由模式层投放，本体不召唤。

## 折射与反制

[入场被动](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L25649)沿用[普通折射](../main-09/dublinn-hound.md#折射与接战)，自身法抗从 0 升至 70。沉默期间暂停加值和反制，解除后恢复。折射被清洗后，两项都失效。

[镜眼反制](../../../../packages/battle/src/content/enemies/act3autochess/mirror-eye/countermeasure.ts)按 [Holder 4378](../../../research/evidence/enemy-e1-c-20261211/holder.json#L3095) 在 HP 伤害提交后的 `targetApplied` 检查镜眼仍有有效折射且未沉默。只对最终类型为法术的伤害生效，包括有来源的持续法伤。取消的伤害、生命流失和无源伤害不触发。按本次伤害的实际来源施加攻速减益，击杀归属不能代替来源。无行动能力的来源没有攻速可修改。

来源攻击速度加算 −50，持续 3 秒（90 Tick）。同一目标被多只镜眼反制时，`acrefm[atk-spd-down]` 按 EXTEND 共组，刷新剩余时间并保留首次施加者，不叠加数值。已施加的减益独立计时，镜眼随后沉默或离场不会撤回。[回归](../../../../packages/battle/test/content/enemies/act3autochess/mirror-eye.test.js)覆盖来源资格、折射停用与跨镜眼续期。

## 普攻

[默认模式](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L28574)仅装配[物理近战](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L33456)，受阻时按攻击力 100% 直击阻挡者。客户端 26-11-27 的 Attack 原长 35 帧，第 17 帧命中，缩放上限 1。基础周期 120 Tick，沉默不影响普攻。
