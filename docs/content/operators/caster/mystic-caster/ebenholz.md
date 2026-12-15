# 黑键

## 支持范围

普通战斗全部合法养成、潜能、三技能 1–10 级、强弱法、倚音、MSC-X／Y／Δ 各三阶与旧日残影。见[个人验收](../../../../../packages/battle/test/content/operators/caster/mystic-caster/ebenholz.test.js)、[分支契约](README.md)、[原表](../../../../research/evidence/b5-mystic-caster-20261211/tables.json)。

## 关键机制与依据

- [Case 92](../../../../research/cases/92-mystic-charge-and-ammunition.md) 与[原生计数](../../../../research/evidence/b5-mystic-caster-20261211/native.json)确认普通槽优先填充，精一后另有一份精英／领袖专用。一般目标只消耗普通部分。强弱法只增幅储能弹。X 改容量与倍率，Y 每九 Tick 按任一库存给攻速。
- 倚音对每次弹体接触检查 1.1 格内其他敌人。孤立附加法伤，Y 二阶起有邻敌时只溅射其他敌人。Δ 按本人或残影法伤输出值的 8% 施加固定凋亡 EP，先于目标抵挡。Δ 二阶起在倚音法伤后检查凋亡爆发恢复，元素 HP 段与孤立独立。见[附着与输出筛选](../../../../research/evidence/b5-mystic-caster-20261211/holder.json)。
- S1 以当前范围、间隔与倍率发射全部适用弹体。S3 只选精英／领袖，开启将存量全转专用，期间新存也进入专用，放大完整强弱法倍率。手停和到期均保留至多一份专用，余量转回普通。见[攻击绑定](../../../../research/evidence/b5-mystic-caster-20261211/prefabs.json)、[动画](../../../../research/evidence/b5-mystic-caster-20261211/animation.json)。
- S2 在可用攻击轮自动施法，缺格保留技力。第 11 帧逐格选取可部署位置，优先地面敌人所在格，再选覆盖敌人的格，余格随机。第一格免费，每多放一只优先扣专用。装置类 Token 可手撤，主人离场或满 30 秒退出。触发后等 0.93 秒重选 [1.35 格地面目标](../../../../research/evidence/b5-mystic-caster-20261211/ranges.json)，向残影中心施加一次[推力](../../../../research/cases/15-locomotion-native-semantics.md)，按主人攻击力和同级召唤物技能倍率结算法伤，结束撤回。来源、击杀和命中样本均归残影。

## 取舍与未核实项

S1 使用六帧开场，普通及技能弹体按实际接触读取攻击力。来源注销后主伤使用发射缓存并失去来源，未继续生成倚音。残影按生效时的主人攻击力计算，触发至爆炸间主人属性改变时的原生采样点未独立核实。地块按有效攻击范围、可部署类型、普通场地条件与占用检查，允许高台。
