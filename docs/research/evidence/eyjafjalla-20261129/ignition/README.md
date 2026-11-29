# 点燃

2026-11-29 从国服 Windows 安装目录提取默认技能与弹道，源指纹、SerializedFile、PathID 和对象哈希见 [资源字段](prefabs.json)。[附加伤害](extra-damage.json) 来自仓库已固定的数据镜像。公开玩法对照为 [PRTS 艾雅法拉技能 2](https://prts.wiki/w/艾雅法拉#技能)，原生取证范围限定于静态非 XLua 分支。

从仓库根目录运行以下命令复查。第一条输出整对象，归档保留战斗相关字段。半径来自同一弹道 GameObject 的 CircleCollider2D，PathID 为 -5376581211278971032，可用同一归档读取器的 type tree 解码。

```sh
game='/mnt/c/Program Files/Hypergryph Launcher/games/Arknights Game'
tool=.agents/skills/arkbattle-native-research/scripts
python3 docs/research/evidence/targeting-aoe-source-20261109/extract_config.py --game "$game" --bundle 'battle/prefabs/[uc]skills.ab' --bundle 'battle/prefabs/[uc]projectiles.ab' --root skchr_amgoat_2 --root projectile_amgoat_s2 --out /tmp/ignition-prefabs.json
python3 "$tool/config.py" assets/arknights-game-data/zh_CN/gamedata/battle/buff_template_data.json --out /tmp/ignition-extra.json select /amgoat_s_2
uv run --locked "$tool/native.py" --game "$game" --out /tmp/ignition-native.json disasm 74347 74350 74353 74356 74328 74330 74331 72625 72627 72630 72637 99141 99143 99145 88209
uv run --locked "$tool/native.py" --game "$game" --out /tmp/ignition-damage-body.json disasm-at 0x1810f547d
uv run --locked "$tool/native.py" --game "$game" --out /tmp/ignition-movement.json disasm 72393 72397
uv run --locked "$tool/native.py" --game "$game" --out /tmp/ignition-forced-reach.json disasm-at 0x1808fedf2
```

DLL SHA-256 为 `cf7956bf88a61986859ef55c026d231713e2d12cf69ffd9a19779ab491cf76ff`，metadata SHA-256 为 `e58fb854ae519bc22f7d8bc7ac83502425a51b896a907a3374f5215202f9caa5`。完整源版本与通用生命周期见[案例 27](../../../cases/27-attack-additions-and-damage-events.md)及[案例 33 §4.6](../../../cases/33-targeting-and-targetable-pipeline.md#46-来源离场后的真实群攻弹道)。

| 方法 | 复查点 |
| --- | --- |
| ReplacementSkill.OnBeforeAttack #74350、NextAttackOrCombatSkill.DoCast #74330 | 前者未预登记的普通分支在 `0x1809cbbc6` 转到攻击前路径。后者读取一份技能费用，在 `0x1809bb1d0` 支付。 |
| ReplacementSkill.OnCastFinish #74356 | 上游结束后在 `0x1809cbc73` 检查配置的目标死亡退款，要求结束原因为 3 且 Ability 仍处于释放前阶段。 |
| HitBehaviour.OnProjectileReached #88209 | `0x180dc0145` 在落点查碰撞对象。选出名单后才取得来源做选择通知，随后按名单作用。 |
| Projectile.ActionController.OnHitTarget #72625 | `0x180920837–0x180920882` 比对存储的主目标并仅向其附着技能的减抗，再执行该次命中的动作。 |
| Projectile.ActionController.OnProjectileStop #72627、_AttachExtraBuffWhenStop #72637 | 普通停止有独立的额外 Buff 路径，在 `0x180921ed4` 取原目标，`0x18092201a` 安装 `amgoat_s_2`。 |
| AdvancedApplyDamage.Execute #99141 | 从 `0x1810f547d` 展开普通分支。源有效时，模板各非默认路径均关闭，`0x1810f55ba → 0x1810f5674 → 0x1810f5742 → 0x1810f5794` 调 CalculateDamageBySource。模板中的 `_emitSourceOnCalculateDamage` 不能单独决定是否发来源公式事件。该模板位于 Buff 的 ON_BUFF_START，常规 RangedAttack 发射阶段只预处理自己的 HIT_TARGET 动作。来源无效且无缓存时，`0x1810f5549–0x1810f5584` 退出；其构造函数 #99145 在 `0x1810f617c–0x1810f6188` 把缓存设为 −1。 |

点燃本次配置的选敌时点为 `AT_BEGINING=0`。实际 `AbilityStandard/<_DoCast>.MoveNext` #64190 在 `0x180611583/5e0/632` 分别测试 1、3、2；三处重选失败才跳至 `0x180611920` 以 `TARGET_DEAD` 结束。时点 0 直接进入技能释放。当前 `EasyToStartAbility._interuptIfTargetDead` 字段偏移为 0x119，#93977 于 `0x180f9ec12` 按 false 选择只等攻击事件的谓词，#64132 于 `0x1805fc7b4/7bb` 检查已绑定目标并跳过失效项。#67724 的一般释放许可返回 true。故在默认前摇中仅失去目标时，这些分支均不提供理由 3；无法发射也不触发 #74356 的退款。该结论限定本技能的默认攻击过程。释放前首次选择及重选分流的完整正文保存在[目标链原件](../../nymph-action-settlement-20261103/target/selected-native.json)。

点燃的 `_alwaysReachInTheEnd=0`，`_forceReachedWhenTimeup=1`。在提前停止或寿命到期时，根先做原目标保底，ActionController 附加原目标 Buff，再通知 Movement。若此前未抵达且未被消除，BasicMovement.OnProjectileStop #72393 在 `0x18090000d` 调用 DealReached #72397。追踪对象仍存在时，该方法取原目标地图平面位置（`0x1808fee88/eeaa`），先以 `0x1808fef33` 更新弹道位置，再在 `0x1808fef3d` 广播 Reached。追踪引用失效、无建筑物处理且未设置强制重定位时，`0x1808fee01` 直接跳到广播，保留弹身当前位置。正常飞行先到达并按碰撞范围命中，再按停止规则保底并结算原目标 Buff。见[案例 17 §3](../../../cases/17-projectile-stop-and-termination.md#3-stop-内部的准确顺序)。

减抗带有 `independentCharacterSource=1`。原生在失去来源时复用目标上首个同前缀 Buff 组。ArkBattle 按 Effect 的来源分区约定，在发射时保存该干员的卡牌引用，无卡宿主保存单位引用，使同一来源的旧弹道与重部署命中共用分区。落点的 Effect.source 依然取当时有效来源或 null。来源失效后的溅射选敌沿用弹道发射时保存的范围筛选样本。见[案例 01 §9.2](../../../cases/01-buff-installation-and-parent-scope.md)、[Effect 分区](../../../../architecture/effect.md)及[弹道的范围来源](../../../../architecture/projectile.md)。
