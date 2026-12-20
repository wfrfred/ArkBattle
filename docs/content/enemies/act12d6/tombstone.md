# “墓碑”

[敌人表](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/enemydata/enemy_database.json#L390330) `9a712102` 的 `enemy_2008_flking` 等级 0。[rogue2_b-10](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/roguelike/ro2/level_rogue2_b-10.json) 第 0 波第 0 片第 1 项，路线 1，无覆写。[本体](../../../../packages/battle/src/content/enemies/act12d6/tombstone/unit.ts)地面步行，阻挡体积 1，命中圆半径 0.1，免疫沉默。地图的攻防、费用、再部署规则不属于本体。

## [防护](../../../../packages/battle/src/content/enemies/act12d6/tombstone/shield.ts)

依据 [Case 110](../../../research/cases/110-bounty-boss-protection-phase-and-movement.md) 和[组件与 Holder](../../../research/evidence/enemy-e2-c-20261211/config.json)：

- RefreshShield `5924170616915326753` 独立于模式，初始冷却 10 秒，无需攻击目标。Skill 第 9/28 帧由 `4234251069065164577` 取当前生命上限 × `hp_ratio`（10%）。160 只结束本技能旧盾，299 为无限期全类屏障，耗尽即止。施法结束再计 30 秒。

## [攻击与模式](../../../../packages/battle/src/content/enemies/act12d6/tombstone/action.ts)

[原生组件](../../../research/evidence/enemy-e2-c-20261211/config.json) 与客户端 26-11-27 的骨骼 `-1264197605813110681`（30 帧/秒，映射速度 1）：

- [AtkDown 的 Holder 159](../../../research/evidence/enemy-e2-c-20261211/config.json#L10901) 监听[来源公式事件 14](../../../research/cases/11-damage-apply-and-hp-application.md#L264)，仅自身打出的远程伤害在防御前乘 `atkdown.atk_scale`（0.4），包括溅射。
- 空闲选半径 2.2 内地面目标。远攻 `2280619605808215841`、`-7246079877183867103` 的 Attack_1 第 19/42 帧发射物理弹。projectile_enemy_flking（`7688201260956820472`、`-5725472202320206856`）速度 5，寿命 10 秒。到达按 `5728141248642065400` 与 `-8766793735825349640` 的 3×3 方框命中地空，忽略迷彩，按 [Case 38](../../../research/cases/38-damage-classification-and-permissions.md) 区分主目标 NORMAL 和旁人 SPLASH。
- 接战组 `-8324455539167693023`、`-5681970350659111135` 各等权抽 Attack_3、Attack_2，均第 13/33 帧单体物理攻击阻挡者。近远各自计时，沿用[弩手](../initial/crossbowman.md)的接战切换。
- Checker `5186576242104497953` 在生命比例 ≤90% 时切 Ignite，恢复后切回。两组同威力、同时序，无附加属性。按项目逐帧检查，切换打断普攻，保留普攻冷却与独立施法。

未实测切换与释放同帧的先后、切换后的普攻冷却继承及抛物线对移动目标的到达帧。使用标准二维追踪近似。
