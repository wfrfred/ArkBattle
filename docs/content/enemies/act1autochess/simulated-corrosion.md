# 假想敌：蚀裂

## 支持范围与攻击

[参数](../../../../packages/battle/src/content/enemies/act1autochess/simulated-corrosion/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act1autochess/simulated-corrosion/unit.ts)支持 `enemy_9006_actoxi` 等级 0。卫戍协议 V3_1_1 非教学 [DOT 池](../../../research/evidence/enemy-e1-a-20261211/configuration.json#L5115)中的两种随队敌人由活动投放，本体不召唤。

[Default 模式](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L26605)实际绑定 [MeleeAttack](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L27940) `8949969254427377808`，固定 `_damageType=1`，未开启动态攻击类型。按[普通步行](../README.md#普通步行)近战物理攻击阻挡者。[图鉴 MAGIC](../../../research/evidence/enemy-e1-a-20261211/configuration.json#L119)不能单独确定普攻类型。客户端 26-11-27 的 Attack 原长 36 帧，第 13 帧触发，速度与缩放上限均为 1。基础周期 1.5 秒。

## 死亡毒雾

- [Holder 4367](../../../research/evidence/enemy-e1-a-20261211/holder.json#L3922)响应[被击杀事件 29](../../../research/cases/39-death-attribution-and-attribute-ranges.md#L47)。仅在死亡时有有效击杀者且自身未被沉默时发射。按现有离场契约以仍在场的 killer 表达有效击杀者。沉默解除后恢复发射资格。发射时保存有效攻击力 × `1.damage_atk_scale`，原始每跳威力为 400 × 15% = 60。
- [独立弹道](../../../../packages/battle/src/content/enemies/act1autochess/simulated-corrosion/projectile.ts) `projectile_enemy_actoxi` 由死亡位置出发，按[弹速 5 格/秒](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L830)追踪击杀者。无职业或 TRAP 击杀时回落到自身死亡位置。目标中途消失时采用[最后记忆位置](../../../../packages/battle/src/content/common/projectiles/tracking.ts)。飞行中无伤害，抵达后毒雾固定在落点，发射者注销不终止它。
- [命中筛选](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L1347)逐 Tick 检查半径 0.8 格内敌对地空 DEFAULT 干员及召唤物，忽略迷彩，保留隐匿限制，排除装置。每个目标首次接触后等待 1 秒，此后每秒一次。离圈撤销该目标的附着，重入受逐目标 1 秒命中冷却限制。弹道到期或被消除时按作用域清理全部附着。按[附着配置](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L28366)采用同名 DEFAULT 竞争，重叠时只推进生效实例。
- [Holder 4366](../../../research/evidence/enemy-e1-a-20261211/holder.json#L4067)用缓存威力逐跳计算法术伤害（BUFF / NONE），照常计算目标法抗，禁止受击回技，不关联攻击轮。伤害来源为空，击杀归属保留蚀裂。见[追踪、快照、离圈与陷阱击杀回归](../../../../packages/battle/test/content/enemies/act1autochess/simulated-corrosion.test.js)。

## 取舍

[原表](../../../research/evidence/enemy-e1-a-20261211/configuration.json#L1852)和 [PRTS](https://prts.wiki/w/假想敌：蚀裂)均给出半径 0.8 格、持续 8 秒、每秒 1 跳。项目按抵达后驻留 8 秒实现。[弹体](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L1123)静态寿命为 100 秒，未打开 `getLifeTimeFromBB`，移动组件的默认抵达后等待为 10 秒。实现把 100 秒作为飞行上限。未核实客户端如何将原表半径与驻留时间传给这两个组件。飞行变速与消除按[普通抛物线弹道](../../../research/cases/17-projectile-stop-and-termination.md#L51)处理，驻留和附着周期按世界 Tick 推进。
