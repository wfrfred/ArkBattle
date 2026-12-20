# 深池暗影术师与深池暗影术师队长

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/main-09/dublinn-shadow-caster/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-09/dublinn-shadow-caster/unit.ts)支持等级 0 的 [`enemy_1168_dumage`](../../../research/evidence/enemy-e4-a-20261211/tables.json#L4384) 和 [`enemy_1168_dumage_2`](../../../research/evidence/enemy-e4-a-20261211/tables.json#L4588)。卫戍协议 V3_1_1 非教学配置中，基础型在[折射池](../../../research/evidence/enemy-e4-a-20261211/tables.json#L6343)，两型分别见[词条 15_5 和 15_2](../../../research/evidence/enemy-e4-a-20261211/tables.json#L6395)。[随队名单](../../../research/evidence/enemy-e4-a-20261211/tables.json#L6110)留给模式层。

## 折射与远射

[术师被动](../../../research/evidence/enemy-e4-a-20261211/config.json#L12785)和[队长被动](../../../research/evidence/enemy-e4-a-20261211/config.json#L14488)仅给自身安装[折射](dublinn-hound.md#折射与接战)，不向友军分发面罩。[验收](../../../../packages/battle/test/content/enemies/main-09/dublinn-shadow-caster.test.js)覆盖施法中沉默时法抗从 90 回到基础 20、正常发弹和沉默解除后恢复加值。

[术师](../../../research/evidence/enemy-e4-a-20261211/config.json#L11711)和[队长](../../../research/evidence/enemy-e4-a-20261211/config.json#L13210)的 `_combat` 与 `_attack` 各自指向同一项[远程普攻](../../../../packages/battle/src/content/enemies/main-09/dublinn-shadow-caster/action.ts)。平时在半径 2.5 格内按仇恨选一个[普通地面目标](../../../research/evidence/enemy-e4-a-20261211/config.json#L12629)，受阻时改选阻挡者，沿用同一冷却和弹道。基础周期 90 Tick。客户端 26-11-27 的 Attack 原长 36 帧，第 19 帧发射，缩放上限 1。

两型均发射 [`projectile_enemy_dumage`](../../../research/evidence/enemy-e4-a-20261211/config.json#L19342)，[速度每秒 10 格](../../../research/evidence/enemy-e4-a-20261211/config.json#L19496)，寿命 10 秒。按[单体追踪弹](../../../../packages/battle/src/content/enemies/common/projectile.ts)命中时攻击力的 100% 造成远程法术伤害，发射者已离场时使用发射时的攻击力。
