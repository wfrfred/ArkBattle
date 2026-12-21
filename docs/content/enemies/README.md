# 敌人接入

按[首发目录](#首发目录)或完整 ID 查找家族备忘和支持的[敌人配置](../../architecture/data.md#敌人静态资料)。跨活动复用查[共享机制](#跨家族机制)，关卡覆盖查[已验证的出兵入口](#已验证的出兵入口)。

## 跨家族机制

[基础装配](../../../packages/battle/src/content/enemies/common/)提供选敌、攻击和派生等操作。[共享机制](../../../packages/battle/src/content/enemies/mechanics/)按战斗规则组织，适用条件与代表验收见[公共设施目录](../common/README.md#能力与类别内共享)。具体组合由家族显式选择。

| 机制 | 适用范围与差异 |
| --- | --- |
| [追敌](../../../packages/battle/src/content/enemies/mechanics/pursuit.ts) | [炎佑](act1autochess/yan-guardian.md)、[不眠雪山](act3autochess/sleepless-mountain.md)与[莱塔尼亚召唤物](act3autochess/leithanien-summons.md)按仇恨重选目标，以备用路线追踪目标所在格。失去目标保留最后一格，默认格独立按 5 秒间隔选择。攻击对象、停步和形态切换由各家族决定。 |
| [折射](../../../packages/battle/src/content/enemies/mechanics/refraction.ts) | 深池[侦察犬](main-09/dublinn-hound.md)、[侦察兵](main-09/dublinn-scout.md)、[暗影术师](main-09/dublinn-shadow-caster.md)、[方阵战士](main-09/dublinn-phalanx.md)、[重甲卫士](main-09/dublinn-heavy-defender.md)、[伙友卫队](main-09/dublinn-guard.md)及[守墓石像](main-09/gravekeeper-gargoyle.md)与假想敌[镜膜](act1autochess/simulated-mirror-membrane.md)、[镜眼](act3autochess/mirror-eye.md)、[镜波](act3autochess/simulated-mirror-wave.md)共用。 |
| [深池伙友配对](../../../packages/battle/src/content/enemies/mechanics/dublinn-duo.ts) | [卫队](main-09/dublinn-guard.md)获得减攻速光环，[影刃](main-09/dublinn-shadowblade.md)缩短攻击间隔。影刃没有折射。 |
| [深池方阵](main-09/dublinn-phalanx.md) | 方阵成员之间的加防和叠加规则由家族维护。 |
| [逐火者余烬](../../../packages/battle/src/content/enemies/mechanics/ember.ts) | [逐火战士](act22side/dublinn-flamechaser.md)和[逐火护卫](act22side/dublinn-flamechaser-guard.md)共用次数生命复生，各自提供上限。 |
| [禁锢与解放](../../../packages/battle/src/content/enemies/mechanics/confinement.ts) | [杰斯顿](act15d0/jesselton.md)在切形时解放其他单位。[囚犯](act15d0/prisoner.md)与[重犯](act15d0/recidivist.md)各自装配解放后的能力。 |
| [缴械与沉默](../../../packages/battle/src/content/enemies/mechanics/disarmed.ts) | [寻路者信使](act16side/pathfinder-messenger.md)与[冲击式施术单元](act37side/londinium-equipment.md)施加同一 `disarmed`，信使选敌读取该标记。 |
| [两端连线](../../../packages/battle/src/content/enemies/mechanics/laser-link.ts) | [强化铳](act1autochess/simulated-hunter.md)与簧每 9 Tick 更新宽 0.5 格的连线，[冲击之械](act3autochess/impact-machine.md)每 Tick 更新宽 2.9 格的连线。建立时两端须存活且目标端未消失，接触光环被拒时不产生弹道或发射事件。共用端点存续与矩形接触判定，目标资格、伤害和减速由各自机制负责。 |

## 行动与形态

[Web 绑定表](../../../packages/web/README.md#敌人动作绑定)从原生能力引用生成。敌人只提供[战斗事实](../../architecture/event.md#content-event)。有目标的攻击由模板报告行动 ID 和时长因子，多种招式共用执行时在准备阶段提供 `variant`。例如[墓碑](act12d6/tombstone.md)把战斗已抽出的近战能力交给投影，播放不再次抽签。独立施法在实际开始时报告，单纯更新技力无需派发。

多形态敌人通过 `mode` 读取已有行动、效果或属性贡献。模式键对应预制体的 UnitMode，未提供查询时使用第一模式。持续形态可随时重读，带独立过渡的切换另由业务报告。接入新分支时同步核对原生模式、行动及变体，并重新生成绑定表。

## 首发目录

按 [PRTS 敌人导航](https://prts.wiki/w/模板:敌人导航)的首次登场分组，用[图鉴](../../../assets/arknights-game-data/zh_CN/gamedata/excel/enemy_handbook_table.json)编号和名称核对。首列链接源码目录，家族名链接备忘。[目录命名](../../architecture/api-conventions.md#内容命名与构造入口)沿用家族第一次登场的篇章。入口与候选来源按实际接入范围填写。

- [重装防御者](initial/heavy-defender.md)一家归初始。《骑兵与猎人》新增的[重装五十夫长](https://prts.wiki/w/重装五十夫长)仍放在该家族。
- 鸭爵、高普尼克、流泪小子和圆仔的隐藏乐队变体与本体共用图鉴，归档仅确认家族来源。
- 《卫戍协议：盟约》上下半共用首期目录 `act1autochess`。这些目录只管理敌人本体，玩法调度归外部。

| 家族首发 | 家族 | 已支持的数据库 ID | 入口与候选来源 |
| --- | --- | --- | --- |
| [初始](../../../packages/battle/src/content/enemies/initial/) | [猎狗、猎狗pro](initial/hound.md) | `enemy_1000_gopro`、`enemy_1000_gopro_2` | 普通关卡、卫戍协议 m01 首次出兵 |
| [初始](../../../packages/battle/src/content/enemies/initial/) | [弩手](initial/crossbowman.md) | `enemy_1003_ncbow` | 普通关卡出兵 |
| [初始](../../../packages/battle/src/content/enemies/initial/) | [妖怪、妖怪 MKII、威龙](initial/yokai.md) | `enemy_1005_yokai`、`enemy_1005_yokai_2`、`enemy_1005_yokai_3` | 基础型波次及分支，后两型特殊敌及随队 |
| [初始](../../../packages/battle/src/content/enemies/initial/) | [重装防御者、重装防御组长、重装五十夫长](initial/heavy-defender.md) | `enemy_1006_shield`、`enemy_1006_shield_2`、`enemy_1006_shield_3` | 组长在 h07_01、h07_01_s 出兵，其余为悬赏或特殊敌候选 |
| [初始](../../../packages/battle/src/content/enemies/initial/) | [源石虫](initial/originium-slug.md) | `enemy_1007_slime` | 卫戍协议 01 首次出兵 |
| [初始](../../../packages/battle/src/content/enemies/initial/) | [潜伏者](initial/lurker.md) | `enemy_1009_lurker` | 随队、悬赏 |
| [初始](../../../packages/battle/src/content/enemies/initial/) | [萨卡兹大剑手、萨卡兹大剑组长](initial/sarkaz-greatswordsman.md) | `enemy_1010_demon`、`enemy_1010_demon_2` | 特殊敌候选及随队 |
| [初始](../../../packages/battle/src/content/enemies/initial/) | [御4](initial/defense-drone.md) | `enemy_1017_defdrn` | 特殊敌候选、随队 |
| [初始](../../../packages/battle/src/content/enemies/initial/) | [隐形弩手、隐形弩手组长](initial/invisible-crossbowman.md) | `enemy_1019_jshoot`、`enemy_1019_jshoot_2` | 随队、悬赏 |
| [初始](../../../packages/battle/src/content/enemies/initial/) | [高能源石虫](initial/infused-originium-slug.md) | `enemy_1021_bslime` | 悬赏本体，死亡弹由本体发射 |
| [初始](../../../packages/battle/src/content/enemies/initial/) | [隐形术师](initial/invisible-caster.md) | `enemy_1023_jmage` | 悬赏本体 |
| [初始](../../../packages/battle/src/content/enemies/initial/) | [寻仇者](initial/avenger.md) | `enemy_1025_reveng` | 悬赏 |
| [初始](../../../packages/battle/src/content/enemies/initial/) | [幽灵组长](initial/ghost-leader.md) | `enemy_1026_aghost` | 给定悬赏词条选出的 ID 后构造本体 |
| [初始](../../../packages/battle/src/content/enemies/initial/) | [碎骨](initial/skullshatterer.md) | `enemy_1500_skulsr` | `main_02-10` 波次出兵 |
| [初始](../../../packages/battle/src/content/enemies/initial/) | [萨卡兹百夫长](initial/sarkaz-centurion.md) | `enemy_1501_demonk` | `main_03-04` 波次出兵 |
| [初始](../../../packages/battle/src/content/enemies/initial/) | [弑君者](initial/crownslayer.md) | `enemy_1502_crowns` | `main_01-08` 波次出兵 |
| [初始](../../../packages/battle/src/content/enemies/initial/) | [W](initial/w.md) | `enemy_1504_cqbw` | `main_01-11` 波次出兵 |
| [骑兵与猎人](../../../packages/battle/src/content/enemies/1stact/) | [大鲍勃](1stact/big-bob.md) | `enemy_1001_bigbo` | `a001_06` 波次出兵 |
| [主线第五章](../../../packages/battle/src/content/enemies/main-05/) | [暴鸰](main-05/bombtail.md) | `enemy_1040_bombd` | 04 等波次、悬赏 |
| [主线第五章](../../../packages/battle/src/content/enemies/main-05/) | [法术大师 A1、A2](main-05/arts-master.md) | `enemy_1041_lazerd`、`enemy_1041_lazerd_2` | A1 逃离关波次，两型特殊敌，A2 悬赏 |
| [主线第五章](../../../packages/battle/src/content/enemies/main-05/) | [寒霜](main-05/frost-drone.md) | `enemy_1042_frostd` | 03 波次、随队 |
| [主线第五章](../../../packages/battle/src/content/enemies/main-05/) | [宿主士兵](main-05/possessed-soldier.md) | `enemy_1043_zomsbr` | 特殊敌随队 |
| [主线第五章](../../../packages/battle/src/content/enemies/main-05/) | [粉碎攻坚手、粉碎攻坚组长](main-05/defense-crusher.md) | `enemy_1045_hammer`、`enemy_1045_hammer_2` | 特殊敌候选 |
| [火蓝之心](../../../packages/battle/src/content/enemies/act3d0/) | [步兵](act3d0/infantry.md) | `enemy_1046_agent` | 特殊敌随队 |
| [火蓝之心](../../../packages/battle/src/content/enemies/act3d0/) | [“庞贝”](act3d0/pompeii.md) | `enemy_1050_lslime` | `rune_09-02` 波次出兵 |
| [喧闹法则](../../../packages/battle/src/content/enemies/act5d0/) | [鼠王](act5d0/rat-king.md) | `enemy_1509_mousek` | `memory_christ_1` 波次出兵 |
| [主线第六章](../../../packages/battle/src/content/enemies/main-06/) | [宿主重装士兵](main-06/possessed-heavy-defender.md) | `enemy_1061_zomshd` | 特殊敌随队 |
| [主线第六章](../../../packages/battle/src/content/enemies/main-06/) | [狂暴宿主组长](main-06/enraged-possessed-leader.md) | `enemy_1062_rager_2` | 悬赏 |
| [主线第六章](../../../packages/battle/src/content/enemies/main-06/) | [雪怪小队](main-06/yeti-squadron.md) | `enemy_1064_snsbr` | 随队 |
| [主线第六章](../../../packages/battle/src/content/enemies/main-06/) | [冰爆源石虫、冰爆源石虫·α](main-06/chill-originium-slug.md) | `enemy_1067_snslime`、`enemy_1067_snslime_2` | 基础型 h07_07 波次、随队 |
| [主线第六章](../../../packages/battle/src/content/enemies/main-06/) | [雪怪小队破冰者](main-06/yeti-icecleaver.md) | `enemy_1069_icebrk_2` | `hard_06-03` 波次出兵 |
| [生于黑夜](../../../packages/battle/src/content/enemies/act9d0/) | [萨卡兹刀兵](act9d0/sarkaz-swordsman.md) | `enemy_1071_dftman` | 随队 |
| [生于黑夜](../../../packages/battle/src/content/enemies/act9d0/) | [萨卡兹穿刺手](act9d0/sarkaz-lancer.md) | `enemy_1072_dlancer` | 特殊敌候选、部分模式限制 |
| [主线第七章](../../../packages/battle/src/content/enemies/main-07/) | [游击队盾卫](main-07/guerrilla-shieldguard.md) | `enemy_1081_sotisd` | h07_07 波次 |
| [沃伦姆德的薄暮](../../../packages/battle/src/content/enemies/act11d0/) | [泥岩巨像](act11d0/mudrock-colossus.md) | `enemy_1092_mdgint` | 悬赏 |
| [沃伦姆德的薄暮](../../../packages/battle/src/content/enemies/act11d0/) | [泥岩](act11d0/mudrock.md) | `enemy_1511_mdrock` | 悬赏目标 |
| [密林悍将归来](../../../packages/battle/src/content/enemies/act12d0/) | [“巨大的丑东西”](act12d0/big-ugly-thing.md) | `enemy_1512_mcmstr` | `act12d0_08` 波次出兵 |
| [刻俄柏的灰蕈迷境](../../../packages/battle/src/content/enemies/act12d6/) | [鸭爵](act12d6/duck-lord.md) | `enemy_2001_duckmi`、`enemy_2001_duckmi_2` | 悬赏、乐队抽选 |
| [刻俄柏的灰蕈迷境](../../../packages/battle/src/content/enemies/act12d6/) | [高普尼克](act12d6/gopnik.md) | `enemy_2002_bearmi`、`enemy_2002_bearmi_2` | 悬赏、乐队抽选 |
| [刻俄柏的灰蕈迷境](../../../packages/battle/src/content/enemies/act12d6/) | [迷路的巨像](act12d6/lost-colossus.md) | `enemy_2003_rockman` | `rogue3_ev-9` 波次出兵 |
| [刻俄柏的灰蕈迷境](../../../packages/battle/src/content/enemies/act12d6/) | [喷气人](act12d6/jetman.md) | `enemy_2004_balloon` | `rogue3_ev-9` 波次出兵 |
| [刻俄柏的灰蕈迷境](../../../packages/battle/src/content/enemies/act12d6/) | [“遗弃者”](act12d6/forsaken.md) | `enemy_2005_axetro` | `rogue3_ev-9` 波次出兵 |
| [刻俄柏的灰蕈迷境](../../../packages/battle/src/content/enemies/act12d6/) | [“墓碑”](act12d6/tombstone.md) | `enemy_2008_flking` | `rogue2_b-10` 波次出兵 |
| [玛莉娅临光](../../../packages/battle/src/content/enemies/act13d5/) | [沸血骑士团精锐](act13d5/boilblood-knight.md) | `enemy_1103_wdkght_2` | 随队 |
| [玛莉娅临光](../../../packages/battle/src/content/enemies/act13d5/) | [锋盔骑士团学徒、“左手”泰特斯·白杨](act13d5/sharphelm-knight.md) | `enemy_1104_lfkght`、`enemy_1104_lfkght_3` | `enemy_1104_lfkght_3` 抽取权重为零、随队 |
| [玛莉娅临光](../../../packages/battle/src/content/enemies/act13d5/) | [腐败骑士、凋零骑士](act13d5/corrupted-knights.md) | `enemy_1513_dekght`、`enemy_1513_dekght_2` | `camp_r_01` 波次出兵 |
| [主线第八章](../../../packages/battle/src/content/enemies/main-08/) | [乌萨斯突击者队长](main-08/ursus-raider.md) | `enemy_1111_ucommd_2` | h07_08 等波次 |
| [主线第八章](../../../packages/battle/src/content/enemies/main-08/) | [帝国炮火先兆者、帝国炮火中枢先兆者](main-08/imperial-artillery.md) | `enemy_1112_emppnt`、`enemy_1112_emppnt_2` | 基础型特殊敌候选，部分模式禁用。中枢型悬赏 |
| [孤岛风云](../../../packages/battle/src/content/enemies/act15d0/) | [普通囚犯、老练囚犯](act15d0/prisoner.md) | `enemy_1116_liprr`、`enemy_1116_liprr_2` | 随队 |
| [孤岛风云](../../../packages/battle/src/content/enemies/act15d0/) | [拳师囚犯](act15d0/boxer-prisoner.md) | `enemy_1118_lidbox_2` | 特殊敌候选 |
| [孤岛风云](../../../packages/battle/src/content/enemies/act15d0/) | [强壮囚犯](act15d0/hardened-prisoner.md) | `enemy_1119_vofsd` | 随队 |
| [孤岛风云](../../../packages/battle/src/content/enemies/act15d0/) | [重犯、传奇重犯](act15d0/recidivist.md) | `enemy_1121_lifbos`、`enemy_1121_lifbos_2` | 特殊敌候选 |
| [孤岛风云](../../../packages/battle/src/content/enemies/act15d0/) | [杰斯顿·威廉姆斯](act15d0/jesselton.md) | `enemy_1516_jakill` | `memory_demkni_1` 波次出兵 |
| [画中人](../../../packages/battle/src/content/enemies/act16d5/) | [“自在”](act16d5/free.md) | `enemy_1517_xi` | `act16d5_ex08` 波次出兵 |
| [源石尘行动](../../../packages/battle/src/content/enemies/act17d0/) | [变异沙地兽、变异沙地兽α](act17d0/mutant-sand-beast.md) | `enemy_1131_sbeast`、`enemy_1131_sbeast_2` | 随队 |
| [源石尘行动](../../../packages/battle/src/content/enemies/act17d0/) | [变异岩蛛、变异岩蛛α](act17d0/mutant-rock-spider.md) | `enemy_1132_sarchn`、`enemy_1132_sarchn_2` | 随队 |
| [源石尘行动](../../../packages/battle/src/content/enemies/act17d0/) | [变异巨岩蛛、变异巨岩蛛α](act17d0/mutant-giant-rock-spider.md) | `enemy_1133_harchn`、`enemy_1133_harchn_2` | 特殊敌候选 |
| [覆潮之下](../../../packages/battle/src/content/enemies/act18d3/) | [底海滑动者、富营养的滑动者](act18d3/deep-sea-slider.md) | `enemy_1148_dssbr`、`enemy_1148_dssbr_2` | 随队、悬赏 |
| [覆潮之下](../../../packages/battle/src/content/enemies/act18d3/) | [盐风主教昆图斯](act18d3/quintus.md) | `enemy_1521_dslily` | h07_04、h07_04_s，含[子代](../devices/tentacle.md) |
| [多索雷斯假日](../../../packages/battle/src/content/enemies/act12side/) | [潜水员](act12side/diver.md) | `enemy_1158_divman` | 随队 |
| [多索雷斯假日](../../../packages/battle/src/content/enemies/act12side/) | [码头水手、码头水手长](act12side/dock-sailor.md) | `enemy_1160_hvyslr`、`enemy_1160_hvyslr_2` | 随队 |
| [多索雷斯假日](../../../packages/battle/src/content/enemies/act12side/) | [控潮术师、领潮员](act12side/tide-caster.md) | `enemy_1161_tidmag`、`enemy_1161_tidmag_2` | 特殊敌候选、悬赏，控潮术师另由术师快艇派生 |
| [多索雷斯假日](../../../packages/battle/src/content/enemies/act12side/) | [术师快艇](act12side/caster-speedboat.md) | `enemy_1162_magmot` | 悬赏 |
| [主线第九章](../../../packages/battle/src/content/enemies/main-09/) | [深池侦察犬、深池侦察犬pro](main-09/dublinn-hound.md) | `enemy_1165_duhond`、`enemy_1165_duhond_2` | 随队、悬赏 |
| [主线第九章](../../../packages/battle/src/content/enemies/main-09/) | [深池侦察兵、深池侦察队长](main-09/dublinn-scout.md) | `enemy_1166_dusbr`、`enemy_1166_dusbr_2` | 随队 |
| [主线第九章](../../../packages/battle/src/content/enemies/main-09/) | [深池暗影术师、深池暗影术师队长](main-09/dublinn-shadow-caster.md) | `enemy_1168_dumage`、`enemy_1168_dumage_2` | 特殊敌候选、悬赏 |
| [主线第九章](../../../packages/battle/src/content/enemies/main-09/) | [深池方阵战士、深池方阵指挥官](main-09/dublinn-phalanx.md) | `enemy_1169_duphlx`、`enemy_1169_duphlx_2` | 随队、悬赏 |
| [主线第九章](../../../packages/battle/src/content/enemies/main-09/) | [深池重甲卫士、深池重甲卫士队长](main-09/dublinn-heavy-defender.md) | `enemy_1170_dushld`、`enemy_1170_dushld_2` | 特殊敌候选、随队、悬赏 |
| [主线第九章](../../../packages/battle/src/content/enemies/main-09/) | [守墓石像、愤怒的守墓石像](main-09/gravekeeper-gargoyle.md) | `enemy_1172_dugago`、`enemy_1172_dugago_2` | 特殊敌候选、悬赏 |
| [主线第九章](../../../packages/battle/src/content/enemies/main-09/) | [深池伙友卫队、深池伙友卫队精英](main-09/dublinn-guard.md) | `enemy_1174_duholy`、`enemy_1174_duholy_2` | 特殊敌候选、随队、悬赏、部分模式限制 |
| [主线第九章](../../../packages/battle/src/content/enemies/main-09/) | [深池伙友影刃精英](main-09/dublinn-shadowblade.md) | `enemy_1175_dushdo_2` | 特殊敌候选、部分模式限制 |
| [长夜临光](../../../packages/battle/src/content/enemies/act13side/) | [无胄盟清扫小队](act13side/armorless-union-cleanup-squad.md) | `enemy_1183_mlasrt` | 悬赏 |
| [风雪过境](../../../packages/battle/src/content/enemies/act14side/) | [冰原卫法者、冰原御法者](act14side/icefield-arts-guard.md) | `enemy_1191_krgrg`、`enemy_1191_krgrg_2` | 特殊敌候选 |
| [风雪过境](../../../packages/battle/src/content/enemies/act14side/) | [锏](act14side/degenbrecher.md) | `enemy_1525_blkswb` | `act14side_08` 波次出兵 |
| [傀影与猩红孤钻](../../../packages/battle/src/content/enemies/rogue-1/) | [骇笑看客](rogue-1/laughing-spectator.md) | `enemy_2009_csaudc` | 悬赏 |
| [将进酒](../../../packages/battle/src/content/enemies/act15side/) | [磨砻、明鉴](act15side/waregeist-seal.md) | `enemy_1195_sfyin`、`enemy_1195_sfyin_2` | 特殊敌候选、随队、悬赏 |
| [将进酒](../../../packages/battle/src/content/enemies/act15side/) | [俗心、雅气](act15side/waregeist-scroll.md) | `enemy_1197_sfshu`、`enemy_1197_sfshu_2` | 特殊敌候选、随队、悬赏、部分模式限制 |
| [将进酒](../../../packages/battle/src/content/enemies/act15side/) | [身观](act15side/waregeist-mirror.md) | `enemy_1199_sfjin` | 特殊敌候选 |
| [将进酒](../../../packages/battle/src/content/enemies/act15side/) | [烹泉、沏虹](act15side/waregeist-teapot.md) | `enemy_1203_sfhu`、`enemy_1203_sfhu_2` | 悬赏 |
| [将进酒](../../../packages/battle/src/content/enemies/act15side/) | [沉沙、新硎](act15side/waregeist-spear.md) | `enemy_1207_sfji`、`enemy_1207_sfji_2` | 特殊敌候选、悬赏、部分模式限制 |
| [将进酒](../../../packages/battle/src/content/enemies/act15side/) | [清明、堂皇](act15side/waregeist-lantern.md) | `enemy_1209_sfden`、`enemy_1209_sfden_2` | h07_03 等波次、悬赏 |
| [将进酒](../../../packages/battle/src/content/enemies/act15side/) | [铁灯盘](act15side/iron-lampstand.md) | `enemy_1210_msfden_2` | 数据库引用、堂皇死亡派生 |
| [吾导先路](../../../packages/battle/src/content/enemies/act16side/) | [寻路者狙击手](act16side/pathfinder-sniper.md) | `enemy_1213_mtrsnp` | 随队 |
| [吾导先路](../../../packages/battle/src/content/enemies/act16side/) | [寻路者阵地破坏者](act16side/pathfinder-breaker.md) | `enemy_1216_cansld` | 随队 |
| [吾导先路](../../../packages/battle/src/content/enemies/act16side/) | [寻路者信使](act16side/pathfinder-messenger.md) | `enemy_1219_mtrbty` | 特殊敌候选 |
| [主线第十章](../../../packages/battle/src/content/enemies/main-10/) | [萨卡兹子裔战士、萨卡兹子裔战士组长](main-10/sarkaz-bloodline-warrior.md) | `enemy_1222_dpvt`、`enemy_1222_dpvt_2` | 随队 |
| [主线第十章](../../../packages/battle/src/content/enemies/main-10/) | [萨卡兹子裔工匠、萨卡兹子裔工匠组长](main-10/sarkaz-bloodline-artisan.md) | `enemy_1223_dmech`、`enemy_1223_dmech_2` | 随队 |
| [主线第十章](../../../packages/battle/src/content/enemies/main-10/) | [萨卡兹子裔补给车、萨卡兹子裔改装补给车](main-10/sarkaz-supply-cart.md) | `enemy_1224_dsuply`、`enemy_1224_dsuply_2` | 随队 |
| [主线第十章](../../../packages/battle/src/content/enemies/main-10/) | [萨卡兹子裔链术师、萨卡兹子裔链术师组长](main-10/sarkaz-bloodline-chain-caster.md) | `enemy_1225_dkmage`、`enemy_1225_dkmage_2` | 特殊敌候选 |
| [主线第十章](../../../packages/battle/src/content/enemies/main-10/) | [萨卡兹子裔集恨者、萨卡兹子裔集怒者](main-10/sarkaz-bloodline-hatred.md) | `enemy_1226_dklord`、`enemy_1226_dklord_2` | 特殊敌候选 |
| [主线第十章](../../../packages/battle/src/content/enemies/main-10/) | [萨卡兹王庭军战士、萨卡兹王庭军精锐战士](main-10/sarkaz-royal-warrior.md) | `enemy_1229_darmy`、`enemy_1229_darmy_2` | 随队 |
| [愚人号](../../../packages/battle/src/content/enemies/act17side/) | [深溟巢涌者、富营养的巢涌者](act17side/nethersea-swarmcaller.md) | `enemy_1234_dsubrl`、`enemy_1234_dsubrl_2` | 特殊敌候选、部分模式限制 |
| [绿野幻梦](../../../packages/battle/src/content/enemies/act19side/) | [莱茵生命防卫科高级成员](act19side/rhine-defense-member.md) | `enemy_1249_lysdb_2` | 随队 |
| [绿野幻梦](../../../packages/battle/src/content/enemies/act19side/) | [Dor-1号失败品、Dor-α号失败品](act19side/dor-failure.md) | `enemy_1251_lysyta`、`enemy_1251_lysyta_2` | 特殊敌随队 |
| [绿野幻梦](../../../packages/battle/src/content/enemies/act19side/) | [Dor-β号复制体](act19side/dor-replica.md) | `enemy_1252_lysytb_2` | 特殊敌随队 |
| [绿野幻梦](../../../packages/battle/src/content/enemies/act19side/) | [测试用动力装甲](act19side/test-power-armor.md) | `enemy_1254_lypa_2` | 部分模式的特殊敌候选 |
| [水月与深蓝之树](../../../packages/battle/src/content/enemies/rogue-2/) | [骨海漂流体](rogue-2/bone-sea-drifter.md) | `enemy_2021_syfish` | 随队 |
| [水月与深蓝之树](../../../packages/battle/src/content/enemies/rogue-2/) | [掠海漂移体](rogue-2/sea-skimmer.md) | `enemy_2025_syufo` | 特殊敌候选 |
| [水月与深蓝之树](../../../packages/battle/src/content/enemies/rogue-2/) | [流泪小子](rogue-2/weeping-boy.md) | `enemy_2034_sythef`、`enemy_2034_sythef_2` | 悬赏、乐队抽选 |
| [主线第十一章](../../../packages/battle/src/content/enemies/main-11/) | [萨卡兹枯朽战士、萨卡兹枯朽战士组长](main-11/sarkaz-withered-warrior.md) | `enemy_1267_nhpbr`、`enemy_1267_nhpbr_2` | 随队、悬赏 |
| [主线第十一章](../../../packages/battle/src/content/enemies/main-11/) | [逐腐兽、疯狂的逐腐兽](main-11/carrion-hound.md) | `enemy_1270_nhstlk`、`enemy_1270_nhstlk_2` | 特殊敌候选、随队、悬赏、部分模式限制 |
| [主线第十一章](../../../packages/battle/src/content/enemies/main-11/) | [萨卡兹枯朽战车、尖端萨卡兹枯朽战车](main-11/sarkaz-withered-tank.md) | `enemy_1272_nhtank`、`enemy_1272_nhtank_2` | 数据库引用、特殊敌候选、悬赏、部分模式限制 |
| [主线第十一章](../../../packages/battle/src/content/enemies/main-11/) | [高准度伦蒂尼姆城防自行炮](main-11/londinium-artillery.md) | `enemy_1273_stmgun_2` | 悬赏 |
| [主线第十一章](../../../packages/battle/src/content/enemies/main-11/) | [萨卡兹王庭军精锐术师](main-11/sarkaz-royal-caster.md) | `enemy_1275_dwlock_2` | 特殊敌候选、部分模式限制 |
| [叙拉古人](../../../packages/battle/src/content/enemies/act21side/) | [家族灭迹人、家族暗影灭迹人](act21side/famiglia-cleaner.md) | `enemy_1283_sgkill`、`enemy_1283_sgkill_2` | 特殊敌候选、悬赏、部分模式限制 |
| [叙拉古人](../../../packages/battle/src/content/enemies/act21side/) | [扎罗，“狼之主”](act21side/zaaro.md) | `enemy_1535_wlfmster` | `rogue6_c-6` 波次出兵 |
| [照我以火](../../../packages/battle/src/content/enemies/act22side/) | [深池逐火战士、深池逐火精锐战士](act22side/dublinn-flamechaser.md) | `enemy_1288_duskls`、`enemy_1288_duskls_2` | 特殊敌候选、随队 |
| [照我以火](../../../packages/battle/src/content/enemies/act22side/) | [深池逐火护卫](act22side/dublinn-flamechaser-guard.md) | `enemy_1292_duskld` | 特殊敌候选 |
| [登临意](../../../packages/battle/src/content/enemies/act23side/) | [山海众头目、山海众秘使](act23side/shanhai-leader.md) | `enemy_1299_ymkilr`、`enemy_1299_ymkilr_2` | h07_11 等波次、特殊敌候选、悬赏 |
| [登临意](../../../packages/battle/src/content/enemies/act23side/) | [“越长尘”](act23side/yuechangchen.md) | `enemy_1302_ymtro_2` | 悬赏 |
| [落叶逐火](../../../packages/battle/src/content/enemies/act24side/) | [灼热源石虫、炽焰源石虫](act24side/blazing-originium-slug.md) | `enemy_1305_mhslim`、`enemy_1305_mhslim_2` | 特殊敌候选、随队、悬赏 |
| [落叶逐火](../../../packages/battle/src/content/enemies/act24side/) | [狂暴凶豕兽](act24side/raging-boar.md) | `enemy_1309_mhboar_2` | 随队 |
| [起源行动](../../../packages/battle/src/content/enemies/crisis-12/) | [“复仇者”](crisis-12/the-avenger.md) | `enemy_1539_reid` | `rune_14-01` 波次出兵 |
| [主线第十二章](../../../packages/battle/src/content/enemies/main-12/) | [萨卡兹悖谬暴虐兵长](main-12/sarkaz-paradox-brute.md) | `enemy_1320_wdrrl_2` | 特殊敌候选 |
| [主线第十二章](../../../packages/battle/src/content/enemies/main-12/) | [枯朽萃聚使徒](main-12/withered-apostle.md) | `enemy_1321_wdarft` | 悬赏 |
| [孤星](../../../packages/battle/src/content/enemies/act25side/) | [军用猎狗、高级军用猎狗](act25side/military-hound.md) | `enemy_1325_cbgpro`、`enemy_1325_cbgpro_2` | 特殊敌候选及随队 |
| [孤星](../../../packages/battle/src/content/enemies/act25side/) | [弧光锋卫](act25side/arc-guard.md) | `enemy_1328_cbjedi` | 特殊敌候选 |
| [孤星](../../../packages/battle/src/content/enemies/act25side/) | [弧光镜卫、弧光镜卫长](act25side/arc-mirror-guard.md) | `enemy_1329_cbshld`、`enemy_1329_cbshld_2` | 特殊敌候选、部分模式限制 |
| [探索者的银凇止境](../../../packages/battle/src/content/enemies/rogue-3/) | [“邪魔的利刃”](rogue-3/demonic-blade.md) | `enemy_2048_smgrd` | `rogue3_b-1` 波次出兵 |
| [探索者的银凇止境](../../../packages/battle/src/content/enemies/rogue-3/) | [陷落雪祀](rogue-3/fallen-snowpriest.md) | `enemy_2050_smsha` | `rogue3_b-2` 波次出兵 |
| [探索者的银凇止境](../../../packages/battle/src/content/enemies/rogue-3/) | [纠缠藤蔓](rogue-3/entangled-vines.md) | `enemy_2052_smgia` | `rogue3_b-3` 波次出兵 |
| [不义之财](../../../packages/battle/src/content/enemies/act28side/) | [护障、护障·P](act28side/barrier-drone.md) | `enemy_1355_mrfly`、`enemy_1355_mrfly_2` | 特殊敌候选、悬赏、部分模式限制 |
| [主线第十三章](../../../packages/battle/src/content/enemies/main-13/) | [新生血裔](main-13/newborn-bloodline.md) | `enemy_1360_dfello` | 随队 |
| [主线第十三章](../../../packages/battle/src/content/enemies/main-13/) | [萨卡兹子裔轰击者、萨卡兹子裔毁击者](main-13/sarkaz-bloodline-bombardier.md) | `enemy_1361_dthrow`、`enemy_1361_dthrow_2` | 随队 |
| [主线第十三章](../../../packages/battle/src/content/enemies/main-13/) | [萨卡兹子裔责罚者、萨卡兹子裔惩戒者](main-13/sarkaz-bloodline-punisher.md) | `enemy_1362_dfat`、`enemy_1362_dfat_2` | 特殊敌候选 |
| [主线第十三章](../../../packages/battle/src/content/enemies/main-13/) | [萨卡兹骸骨卫士长](main-13/sarkaz-bone-guard-leader.md) | `enemy_1363_spnshd_2` | 随队 |
| [崔林特尔梅之金](../../../packages/battle/src/content/enemies/act29side/) | [残党乐团圆号手、巫王乐团圆号手](act29side/remnant-hornist.md) | `enemy_1373_ltnhor`、`enemy_1373_ltnhor_2` | 随队 |
| [崔林特尔梅之金](../../../packages/battle/src/content/enemies/act29side/) | [残党乐团管乐家、巫王乐团管乐家](act29side/wind-instrumentalist.md) | `enemy_1375_ltnclr`、`enemy_1375_ltnclr_2` | 特殊敌候选 |
| [崔林特尔梅之金](../../../packages/battle/src/content/enemies/act29side/) | [残党乐团鼓手、巫王乐团鼓手](act29side/remnant-drummer.md) | `enemy_1376_ltndru`、`enemy_1376_ltndru_2` | 随队 |
| [银心湖列车](../../../packages/battle/src/content/enemies/act30side/) | [访问团新兵、访问团老兵](act30side/delegation-soldier.md) | `enemy_1381_winman`、`enemy_1381_winman_2` | 特殊敌随队 |
| [银心湖列车](../../../packages/battle/src/content/enemies/act30side/) | [“喷射罐”、“喷爆罐”](act30side/jet-canister.md) | `enemy_1385_winbom`、`enemy_1385_winbom_2` | 随队 |
| [银心湖列车](../../../packages/battle/src/content/enemies/act30side/) | [访问团持盾者](act30side/delegation-shieldbearer.md) | `enemy_1387_winshd` | 特殊敌候选 |
| [银心湖列车](../../../packages/battle/src/content/enemies/act30side/) | [“投石机”、“榴弹炮”](act30side/catapult.md) | `enemy_1388_wingnt`、`enemy_1388_wingnt_2` | 特殊敌候选 |
| [银心湖列车](../../../packages/battle/src/content/enemies/act30side/) | [访问团强攻冠军](act30side/delegation-champion.md) | `enemy_1389_winbab_2` | 特殊敌候选 |
| [水晶箭行动](../../../packages/battle/src/content/enemies/act32side/) | [联合政府军犬pro](act32side/coalition-hound.md) | `enemy_1401_pogpro_2` | 特殊敌随队 |
| [水晶箭行动](../../../packages/battle/src/content/enemies/act32side/) | [重装侦察兵](act32side/heavy-scout.md) | `enemy_1402_tgshd_2` | 随队 |
| [水晶箭行动](../../../packages/battle/src/content/enemies/act32side/) | [速射轻弩手、速射劲弩手](act32side/rapid-crossbowman.md) | `enemy_1403_gunsho`、`enemy_1403_gunsho_2` | 随队 |
| [水晶箭行动](../../../packages/battle/src/content/enemies/act32side/) | [重弩突袭者](act32side/heavy-crossbow-raider.md) | `enemy_1404_msnip` | 特殊敌候选、随队、悬赏 |
| [水晶箭行动](../../../packages/battle/src/content/enemies/act32side/) | [战线推进者](act32side/frontline-pusher.md) | `enemy_1406_chghmr` | 特殊敌候选 |
| [水晶箭行动](../../../packages/battle/src/content/enemies/act32side/) | [远眺](act32side/lookout.md) | `enemy_1407_hummbd` | 特殊敌候选 |
| [水晶箭行动](../../../packages/battle/src/content/enemies/act32side/) | [马特奥的近卫](act32side/mateo-guard.md) | `enemy_1409_bdguad_2` | 特殊敌候选 |
| [巴别塔](../../../packages/battle/src/content/enemies/act33side/) | [赏金猎人“骑士”](act33side/bounty-hunter-knight.md) | `enemy_1413_mmstck` | 悬赏 |
| [巴别塔](../../../packages/battle/src/content/enemies/act33side/) | [温顺的武装大驮兽](act33side/docile-armed-burdenbeast.md) | `enemy_1415_mmkabi_2` | 悬赏 |
| [主线第十四章](../../../packages/battle/src/content/enemies/main-14/) | [萨卡兹枯朽前锋、萨卡兹枯朽辟路前锋](main-14/sarkaz-decayed-vanguard.md) | `enemy_1422_lrsldr`、`enemy_1422_lrsldr_2` | 01 等波次、分支、随队 |
| [主线第十四章](../../../packages/battle/src/content/enemies/main-14/) | [恶尘源石虫](main-14/tainted-originium-slug.md) | `enemy_1424_lrboom` | h07_09 波次 |
| [主线第十四章](../../../packages/battle/src/content/enemies/main-14/) | [孽罪奇美拉、渎罪奇美拉](main-14/sinful-chimera.md) | `enemy_1425_lrcmra`、`enemy_1425_lrcmra_2` | 04 等波次、特殊敌候选、部分模式限制 |
| [主线第十四章](../../../packages/battle/src/content/enemies/main-14/) | [“灵幛”](main-14/spirit-veil.md) | `enemy_1427_lrnazg` | 03 等波次 |
| [主线第十四章](../../../packages/battle/src/content/enemies/main-14/) | [魂灵涡流](main-14/soul-vortex.md) | `enemy_1428_lrsoul` | 随队 |
| [主线第十四章](../../../packages/battle/src/content/enemies/main-14/) | [聚焦魂灵残迹、棱镜魂灵残迹](main-14/focusing-soul-remnant.md) | `enemy_1429_lrwzrd`、`enemy_1429_lrwzrd_2` | 随队 |
| [主线第十四章](../../../packages/battle/src/content/enemies/main-14/) | [愧悔魂灵圣杯](main-14/penitent-chalice.md) | `enemy_1430_lrrook` | h07_02 等波次 |
| [主线第十四章](../../../packages/battle/src/content/enemies/main-14/) | [注能魂灵法骸、粹影魂灵法骸](main-14/infused-soul-husk.md) | `enemy_1431_lrmzrd`、`enemy_1431_lrmzrd_2` | 基础型特殊敌候选，粹影型抽取权重为零 |
| [生路](../../../packages/battle/src/content/enemies/act34side/) | [单核掠食者、异光体掠食者](act34side/seaborn-predator.md) | `enemy_1433_dsbasi`、`enemy_1433_dsbasi_2` | 特殊敌随队 |
| [生路](../../../packages/battle/src/content/enemies/act34side/) | [纤核漂游者](act34side/nucleus-drifter.md) | `enemy_1435_dsflys` | h07_10 等波次 |
| [生路](../../../packages/battle/src/content/enemies/act34side/) | [诡核集养者、异光体集养者](act34side/nucleus-collector.md) | `enemy_1436_dsdivi`、`enemy_1436_dsdivi_2` | 随队 |
| [生路](../../../packages/battle/src/content/enemies/act34side/) | [蕴核饲育者、异光体饲育者](act34side/nucleus-breeder.md) | `enemy_1437_dsfull`、`enemy_1437_dsfull_2` | 特殊敌候选 |
| [生路](../../../packages/battle/src/content/enemies/act34side/) | [复核洋流使者](act34side/current-envoy.md) | `enemy_1438_dspred` | h07_04 等波次 |
| [生路](../../../packages/battle/src/content/enemies/act34side/) | [元核孽生者、异光体孽生者](act34side/nucleus-broodling.md) | `enemy_1439_dslntf`、`enemy_1439_dslntf_2` | 特殊敌候选、悬赏 |
| [萨卡兹的无终奇语](../../../packages/battle/src/content/enemies/rogue-4/) | [圆仔](rogue-4/yuan-zai.md) | `enemy_2085_skzjxd`、`enemy_2085_skzjxd_2` | 悬赏、乐队抽选 |
| [太阳甩在身后](../../../packages/battle/src/content/enemies/act35side/) | [“独轮车玩具”](act35side/unicycle-toy.md) | `enemy_10018_sgrobh` | 悬赏 |
| [泰拉饭](../../../packages/battle/src/content/enemies/act36side/) | [简饲源石虫](act36side/domesticated-originium-slug.md) | `enemy_10001_trslim` | 悬赏 |
| [泰拉饭](../../../packages/battle/src/content/enemies/act36side/) | [暴走食人花](act36side/rampaging-maneater.md) | `enemy_10003_trwlpl_2` | 悬赏 |
| [追迹日落以西](../../../packages/battle/src/content/enemies/act37side/) | [“帝国的甲胄”](act37side/imperial-armor.md) | `enemy_10027_vtsk` | h08_01 等波次 |
| [追迹日落以西](../../../packages/battle/src/content/enemies/act37side/) | [未装配刀片、防护背心、冲击式施术单元](act37side/londinium-equipment.md) | `enemy_10028_vtswd`、`enemy_10029_vtshld`、`enemy_10030_vtwand` | h07_06、h07_06_s 引用 |
| [揭幕者们](../../../packages/battle/src/content/enemies/act38side/) | [业余竞演者](act38side/amateur-performer.md) | `enemy_10031_cnvsld` | 随队 |
| [揭幕者们](../../../packages/battle/src/content/enemies/act38side/) | [节日爵士乐手](act38side/festival-saxophonist.md) | `enemy_10034_cnvsax` | 特殊敌候选、悬赏 |
| [揭幕者们](../../../packages/battle/src/content/enemies/act38side/) | [节日气球](act38side/festival-balloon.md) | `enemy_10040_cnvbln` | 悬赏本体，未接入狂欢活动装置 |
| [出苍白海](../../../packages/battle/src/content/enemies/act39side/) | [架桥船工、扶桥老手](act39side/bridge-boatman.md) | `enemy_10042_prtrop`、`enemy_10042_prtrop_2` | 特殊敌候选、随队 |
| [出苍白海](../../../packages/battle/src/content/enemies/act39side/) | [寻险水手](act39side/adventure-sailor.md) | `enemy_10043_sailor` | 随队 |
| [出苍白海](../../../packages/battle/src/content/enemies/act39side/) | [咸鳞汁推荐者](act39side/brine-peddler.md) | `enemy_10044_wintun` | 悬赏 |
| [出苍白海](../../../packages/battle/src/content/enemies/act39side/) | [吉兆飞鳞](act39side/auspicious-parrot.md) | `enemy_10045_parrot` | 悬赏 |
| [相见欢](../../../packages/battle/src/content/enemies/act40side/) | [鼎沸](act40side/boiling-point.md) | `enemy_10054_cjhot` | 悬赏 |
| [挽歌燃烧殆尽](../../../packages/battle/src/content/enemies/act41side/) | [卷心籽](act41side/cabbage-seed.md) | `enemy_10065_ftzlc` | 随队 |
| [挽歌燃烧殆尽](../../../packages/battle/src/content/enemies/act41side/) | [灼藤](act41side/scorching-vine.md) | `enemy_10067_ftsjc` | 特殊敌候选、随队、悬赏、部分模式限制 |
| [主线第十五章](../../../packages/battle/src/content/enemies/main-15/) | [迷茫的修理小助手](main-15/repair-assistant.md) | `enemy_10073_mpcar` | 悬赏本体，出餐终端召唤 |
| [主线第十五章](../../../packages/battle/src/content/enemies/main-15/) | [内测版自助出餐终端](main-15/meal-terminal.md) | `enemy_10077_mpbarr` | 悬赏 |
| [主线第十五章](../../../packages/battle/src/content/enemies/main-15/) | [转译基底·α](main-15/translation-substrate.md) | `enemy_10081_mpplai` | 悬赏 |
| [众生行记](../../../packages/battle/src/content/enemies/act42side/) | [“萨科塔之翼”](act42side/sankta-wing.md) | `enemy_10083_hlbird` | 特殊敌随队 |
| [众生行记](../../../packages/battle/src/content/enemies/act42side/) | [“萨科塔之眼”](act42side/sankta-eye.md) | `enemy_10084_hlegle` | 特殊敌候选、悬赏 |
| [众生行记](../../../packages/battle/src/content/enemies/act42side/) | [“萨科塔昂首”](act42side/sankta-leviathan.md) | `enemy_10085_hllevi_2` | h07_06 等波次 |
| [众生行记](../../../packages/battle/src/content/enemies/act42side/) | [圣堂剑士](act42side/sanctuary-swordsman.md) | `enemy_10087_hlchgr` | 悬赏 |
| [红丝绒](../../../packages/battle/src/content/enemies/act43side/) | [临时收音师](act43side/temporary-sound-engineer.md) | `enemy_10094_crstf` | 悬赏 |
| [红丝绒](../../../packages/battle/src/content/enemies/act43side/) | [心虚设计师](act43side/guilty-designer.md) | `enemy_10097_crshd` | 悬赏 |
| [红丝绒](../../../packages/battle/src/content/enemies/act43side/) | [主角阵营角色](act43side/protagonist.md) | `enemy_10098_crhro` | 悬赏 |
| [红丝绒](../../../packages/battle/src/content/enemies/act43side/) | [反派阵营角色](act43side/villain.md) | `enemy_10099_crvln` | 悬赏 |
| [岁的界园志异](../../../packages/battle/src/content/enemies/rogue-5/) | [矩兽](rogue-5/ju-beast.md) | `enemy_2124_dyjsfg` | `rogue5_b-7`、h07_11 波次出兵 |
| [墟](../../../packages/battle/src/content/enemies/act44side/) | [冒失的小弟](act44side/reckless-underling.md) | `enemy_10112_ymgds` | 悬赏 |
| [墟](../../../packages/battle/src/content/enemies/act44side/) | [水遁忍者](act44side/water-ninja.md) | `enemy_10116_ymgtop` | 悬赏 |
| [墟](../../../packages/battle/src/content/enemies/act44side/) | [澪](act44side/mio.md) | `enemy_10118_ymgprc` | 悬赏 |
| [主线第十六章](../../../packages/battle/src/content/enemies/main-16/) | [集团军重型火炮](main-16/field-army-heavy-artillery.md) | `enemy_10122_uacann_2` | 特殊敌候选、部分模式限制 |
| [主线第十六章](../../../packages/battle/src/content/enemies/main-16/) | [破城者](main-16/city-breaker.md) | `enemy_10123_uareap` | 悬赏 |
| [主线第十六章](../../../packages/battle/src/content/enemies/main-16/) | [集团军中坚盾卫](main-16/field-army-shieldguard.md) | `enemy_10124_uashld_2` | 特殊敌候选 |
| [主线第十六章](../../../packages/battle/src/content/enemies/main-16/) | [异质裂兽·α](main-16/aberrant-beast.md) | `enemy_10127_rkmbst_2` | 悬赏 |
| [雪山降临1101](../../../packages/battle/src/content/enemies/act46side/) | [雪孩子](act46side/snow-child.md) | `enemy_10138_xdsnow` | 悬赏 |
| [雪山降临1101](../../../packages/battle/src/content/enemies/act46side/) | [拥霜羽兽](act46side/frost-featherbeast.md) | `enemy_10141_xdpeng_2` | 悬赏 |
| [卫戍协议：盟约](../../../packages/battle/src/content/enemies/act1autochess/) | [假想敌：蚀裂](act1autochess/simulated-corrosion.md) | `enemy_9006_actoxi` | 特殊敌候选、悬赏 |
| [卫戍协议：盟约](../../../packages/battle/src/content/enemies/act1autochess/) | [假想敌：淤困](act1autochess/simulated-parasite.md) | `enemy_9007_acelem` | h08_02 等波次、初始配置、特殊敌候选 |
| [卫戍协议：盟约](../../../packages/battle/src/content/enemies/act1autochess/) | [假想敌：骨刺](act1autochess/simulated-spine.md) | `enemy_9008_acbunn` | 初始配置、特殊敌候选、部分模式限制 |
| [卫戍协议：盟约](../../../packages/battle/src/content/enemies/act1autochess/) | [假想敌：黑云](act1autochess/simulated-black-cloud.md) | `enemy_9009_acfort` | 初始配置、特殊敌候选 |
| [卫戍协议：盟约](../../../packages/battle/src/content/enemies/act1autochess/) | [假想敌：再生](act1autochess/simulated-regeneration.md) | `enemy_9010_acpupp` | h08_03 等波次、初始配置、特殊敌候选 |
| [卫戍协议：盟约](../../../packages/battle/src/content/enemies/act1autochess/) | [假想敌：镜膜](act1autochess/simulated-mirror-membrane.md) | `enemy_9011_acrefr` | 初始配置、特殊敌候选 |
| [卫戍协议：盟约](../../../packages/battle/src/content/enemies/act1autochess/) | [“炎佑”](act1autochess/yan-guardian.md) | `enemy_9012_acloon` | 友方飞行追敌、灼燃、祛恶之焰 |
| [卫戍协议：盟约](../../../packages/battle/src/content/enemies/act1autochess/) | [假想敌：胄](act1autochess/simulated-armor.md) | `enemy_9013_acstmk`、`enemy_9013_acstmk_2` | h07_01、h08_01 波次 |
| [卫戍协议：盟约](../../../packages/battle/src/content/enemies/act1autochess/) | [“斩胄之剑”与“破胄之锤”](act1autochess/armor-hand.md) | `enemy_9014_acstma`、`enemy_9015_acstmb` | h08_01 波次、返场分支 |
| [卫戍协议：盟约](../../../packages/battle/src/content/enemies/act1autochess/) | [刺胄之弹](act1autochess/armor-missile.md) | `enemy_9016_acstmr` | 两版胄的追踪弹派生 |
| [卫戍协议：盟约](../../../packages/battle/src/content/enemies/act1autochess/) | [假想敌：铳](act1autochess/simulated-hunter.md) | `enemy_9017_achunt`、`enemy_9017_achunt_2` | h07_02、h08_02 波次及双体分支 |
| [卫戍协议：盟约](../../../packages/battle/src/content/enemies/act1autochess/) | [“碎铳之簧”](act1autochess/hunter-spring.md) | `enemy_9018_actrpa`、`enemy_9019_actrpb`、`enemy_9020_actrpc` | h08_02 波次 |
| [卫戍协议：盟约](../../../packages/battle/src/content/enemies/act1autochess/) | [假想敌：管、弦](act1autochess/simulated-pipe.md) | `enemy_9021_acduml`、`enemy_9021_acduml_2`、`enemy_9022_acdumm` | h07_03、h08_03 波次 |
| [卫戍协议：盟约](../../../packages/battle/src/content/enemies/act1autochess/) | [“余音”](act1autochess/reverberation.md) | `enemy_9023_acdums` | h07_03 等波次、分支 |
| [未许之地](../../../packages/battle/src/content/enemies/act47side/) | [开天汽水瓶](act47side/soda-bottle.md) | `enemy_10146_nscola` | 悬赏 |
| [未许之地](../../../packages/battle/src/content/enemies/act47side/) | [遮天面包机](act47side/flying-toaster.md) | `enemy_10147_nsbomb` | 悬赏 |
| [雅赛努斯复仇记](../../../packages/battle/src/content/enemies/act48side/) | [新手祭司学徒](act48side/novice-priest.md) | `enemy_10156_mncrer` | 悬赏 |
| [雅赛努斯复仇记](../../../packages/battle/src/content/enemies/act48side/) | [伊利昂的木驮兽](act48side/ilion-wooden-burdenbeast.md) | `enemy_10159_mntrjn` | 悬赏 |
| [雅赛努斯复仇记](../../../packages/battle/src/content/enemies/act48side/) | [自制投石机](act48side/makeshift-catapult.md) | `enemy_10162_mnctpt` | 悬赏 |
| [人们，我们](../../../packages/battle/src/content/enemies/act51side/) | [搏命养家者](act51side/desperate-breadwinner.md) | `enemy_10196_ubba` | 悬赏 |
| [沉沦者的黑流树海](../../../packages/battle/src/content/enemies/rogue-6/) | [聆风猎手](rogue-6/wind-listener.md) | `enemy_2135_shkrbt` | 悬赏 |
| [直到大地变成一颗酸橙](../../../packages/battle/src/content/enemies/act53side/) | [炫目刀技厨师](act53side/dazzling-chef.md) | `enemy_10229_agactr_2` | 悬赏 |
| [追迹日落以西](../../../packages/battle/src/content/enemies/act37side/) | [阿利斯泰尔，帝国余晖](act37side/alistair.md) | `enemy_9032_aclionk` | h07_06、h07_06_s |
| [探索者的银凇止境](../../../packages/battle/src/content/enemies/rogue-3/) | [“萨米的意志”](rogue-3/will-of-sami.md) | `enemy_9033_acdeer` | h07_07、h07_07_s |
| [卫戍协议·规程](../../../packages/battle/src/content/enemies/act3autochess/) | [“不眠雪山”](act3autochess/sleepless-mountain.md) | `enemy_9024_acsgnt` | 友方追敌、坐定阻挡、碎冰与诱导 |
| [卫戍协议·规程](../../../packages/battle/src/content/enemies/act3autochess/) | [“一个小节”、“一个乐部”](act3autochess/leithanien-summons.md) | `enemy_9025_aclts`、`enemy_9026_acltm` | 友方追敌、阻挡、生命流失与乐部二连 |
| [卫戍协议·规程](../../../packages/battle/src/content/enemies/act3autochess/) | [冲击之械](act3autochess/impact-machine.md) | `enemy_9027_acfnca` | 械的 acfnca 分支 |
| [卫戍协议·规程](../../../packages/battle/src/content/enemies/act3autochess/) | [量变之械](act3autochess/swarm-machine.md) | `enemy_9028_acfncb` | 械的左右 acfncb 分支 |
| [卫戍协议·规程](../../../packages/battle/src/content/enemies/act3autochess/) | [假想敌：械](act3autochess/simulated-machine.md) | `enemy_9029_acfnc`、`enemy_9029_acfnc_2` | h07_08、h08_04 及各自 _s 版 |
| [卫戍协议·规程](../../../packages/battle/src/content/enemies/act3autochess/) | [萨卡兹子裔寄生者](act3autochess/sarkaz-bloodline-parasite.md) | `enemy_9030_acpara` | 特殊敌候选 |
| [卫戍协议·规程](../../../packages/battle/src/content/enemies/act3autochess/) | [假想敌：镜波](act3autochess/simulated-mirror-wave.md) | `enemy_9031_acrefd` | 随队 |
| [卫戍协议·规程](../../../packages/battle/src/content/enemies/act3autochess/) | [假想敌：影役](act3autochess/simulated-shadow.md) | `enemy_9034_acblk` | 特殊敌候选 |
| [卫戍协议·规程](../../../packages/battle/src/content/enemies/act3autochess/) | [假想敌：茧](act3autochess/simulated-cocoon.md) | `enemy_9035_acspider`、`enemy_9035_acspider_2` | h07_09、h08_05 及各自 _s 版 |
| [卫戍协议·规程](../../../packages/battle/src/content/enemies/act3autochess/) | [淤困之茧](act3autochess/binding-cocoon.md) | `enemy_9036_acweb` | 网弹抵达时在目标当前格生成 |
| [卫戍协议·规程](../../../packages/battle/src/content/enemies/act3autochess/) | [假想敌：鳍](act3autochess/simulated-fin.md) | `enemy_9037_aceel`、`enemy_9037_aceel_2` | h07_10、h08_06 及各自 _s 版 |
| [卫戍协议·规程](../../../packages/battle/src/content/enemies/act3autochess/) | [“模拟宝藏”](act3autochess/simulated-treasure.md) | `enemy_9038_achest` | 友方禁部署地块、敌方地面接触销毁 |
| [卫戍协议·规程](../../../packages/battle/src/content/enemies/act3autochess/) | [假想敌：镜眼](act3autochess/mirror-eye.md) | `enemy_9039_acrefm` | 特殊敌候选 |
| [卫戍协议·规程](../../../packages/battle/src/content/enemies/act3autochess/) | [假想敌：丛生](act3autochess/simulated-thicket.md) | `enemy_9040_accrit` | h08_05 等波次、特殊敌候选 |

[敌人构造目录](../../../packages/battle/src/content/enemies/catalog.ts)的 `enemyFactories` 按完整 ID 登记家族工厂。单一 ID 家族在 `parameters.ts` 导出 `enemyId`，多变体家族导出完整 `enemyIds`，并将同一列表交给 `readEnemyId` 校验。[supportedIds](../../../packages/battle/src/content/enemies/resolver.ts) 供全量登记和按需装配读取这份声明。关卡出兵、其他玩法选择及技能派生分别负责本次出生的条件、路线和登记。卫戍协议在这里仅验证选中的出兵动作和单位行为，完整玩法与自动投放仍由外部提供。

卫戍协议的动态入口按 `activity_table.json` 中 `AUTOCHESS.act3autochess.V3_1_1` 的非教学配置核对。特殊敌权重及随队槽位查 `specialEnemyInfoDict`，禁用名单查 `modeDataDict`，悬赏查 `effectBuffInfoDataDict`。表中的候选、随队和悬赏只确认了配置来源及指定 ID 后的本体行为，实际抽选、投放和奖励结算尚未接入。

## 能力装配

- [资料分层](../../architecture/data.md#敌人静态资料)后，家族用 [readEnemyId 和 assertPrefab](../../../packages/battle/src/content/enemies/common/parameters.ts) 校验完整 ID 及预期 Prefab。鸭爵、高普尼克、流泪小子和圆仔的乐队变体使用各自基础型 Prefab，保留出兵时的完整 ID。[敌人解析器](../../../packages/battle/src/content/enemies/resolver.ts)单独读取计数和出口扣血参数，直接构造敌人只需本体参数。
- [baseUnit](../../../packages/battle/src/content/enemies/common/unit.ts)装配基础属性、分类与受选等共同能力。各家族显式选择空地层、路线、空间存在、阻挡、行动与特性。攻击力属于 Offense，无攻击单位也能保留该属性，无需提供攻击间隔。
- 敌人[命中圆](../../architecture/semantics.md#已确认的项目政策)的默认半径为 0.1 格，[魂灵涡流](main-14/soul-vortex.md)为 0.25 格。目标圆心在射程外时，命中圆与范围相交仍满足[射程判定](../../../packages/battle/test/content/enemies.test.js)。

## 特殊攻击与技能

[卫戍协议·规程的分场](../../../packages/battle/src/content/enemies/act3autochess/arena.ts)按根格所在列划分，17 列双人图的中列 8 不属于任一侧。械的洪流和茧的捕食各自选取每侧的八职业干员，目标数量和排序独立。茧的普攻与酸雨沿用分场，不限职业。

- 行动资格按[实际绑定](../../research/cases/08-action-eligibility-and-interruption.md)决定。普通缴械阻止普攻及替代普攻。独立技能按自己的启动限制、冷却和目标选择发动。受阻体积取 Prefab，例如[乌萨斯突击者队长](main-08/ursus-raider.md)占 2，[破城者](main-16/city-breaker.md)占 3。
- [初始冷却](../../../packages/battle/src/content/enemies/common/hook.ts)只向指定行动转交本地剩余时间，保留技能的完整周期。独立技能的等待消耗 [DELTA 时钟](../../research/cases/39-death-attribution-and-attribute-ranges.md#L226)，施放结束后再计算下一轮等待。[攻回替代普攻](../../../packages/battle/src/content/enemies/mechanics/charged-strike.ts)共用普攻周期，技能触发冷却另按宿主时间倍率推进。技力、模式检查和动画各自遵守所属契约。
- 速射轻弩手与管的[连射等待](../../../packages/battle/src/content/enemies/mechanics/multi-ranged-attack.ts)在每段开始时取当前动画倍率，保留起手总时长。频次簧逐发等待动画事件，按原时间线发射。
- 技能黑板、技力和多能力绑定见[静态资料](../../architecture/data.md#敌人静态资料)。[速射轻弩手](act32side/rapid-crossbowman.md)验证迟钝和缴械，[粉碎攻坚手](main-05/defense-crusher.md)验证攻回、沉默与消费时点，[寄生](act1autochess/simulated-parasite.md)和[重犯](act15d0/recidivist.md)验证同步触发的应用。

## 派生、复生和运载

- [派生](../../../packages/battle/src/content/enemies/common/summon.ts)使用子体自己的资料和新 Ref。继承主路线、游标和偏移，已通过的路点不再执行。延迟出生保存落点和路线，父体退场后仍会执行。各子体从实际入场起按配方登记等待，抵达终点按自身资料扣生命值，按[召唤物统计契约](../../research/cases/30-scheduler-action-data-fields.md#L105)不计普通出怪的完成数和击杀数。见[变异沙地兽回归](../../../packages/battle/test/content/enemies/act17d0/mutant-sand-beast.test.js)。
- [出餐终端](main-15/meal-terminal.md)在行动中召唤。[变异岩蛛](act17d0/mutant-rock-spider.md)、[器伥](act15side/waregeist-seal.md)和[萨卡兹子裔](main-10/sarkaz-bloodline-warrior.md)各自决定死亡时能否派生。需要排除坠落的机制在移除期间查询[地穴控制器](../../../packages/battle/src/content/terrain/controller.ts)。有障碍外召唤配置的[寄生者](act3autochess/sarkaz-bloodline-parasite.md)等近似取最近的可步行八邻格。
- [同体复生](../../../packages/battle/src/content/enemies/mechanics/rebirth.ts)保留 Ref、路线和出怪登记。[逐火战士](act22side/dublinn-flamechaser.md)与[假想敌再生](act1autochess/simulated-regeneration.md)只在特殊形态使用[次数生命](../../../packages/battle/src/content/common/effects/hit-count.ts)。每笔准入的正扣血量在提交时换算为 1，接收和伤判数据保留原值。[隐德来希](../operators/guard/reaper/entelechia.md)按当前生效身份判断能否窃取生命上限。
- 次数生命抑制自然回复。普通治疗和正向调整通过接收后，在 [gainCommitting](../../architecture/vitality.md#hp-增加提交前) 保留原生命与债务。固定且禁止取消的治疗也保留接收量，实际增量和可转换溢出均为 0。退出次数形态后恢复普通结算。尚未发现这样的实际生产者。
- [运载](../../../packages/battle/src/content/enemies/mechanics/transport.ts)暂停已有乘员的路线并使其消失。卸载时[木驮兽](act48side/ilion-wooden-burdenbeast.md)转交自身路线，[越长尘](act23side/yuechangchen.md)让乘员恢复原路线。双方任一退场即释放对应座位。

## 普通步行

- [步行运动和标准受力体](../../../packages/battle/src/content/enemies/common/movement.ts)各自独立。[入场 Hook](../../../packages/battle/src/content/enemies/common/hook.ts)分别登记行动停步与路线朝向。幽灵组长无需行动停步。
- [攻击阻挡者](../../../packages/battle/src/content/enemies/common/attack.ts)的近战行动只选择当前阻挡者，行动占用期间暂停行进，释放时复验目标能否受伤。各攻击声明自己的伤害类型、占用时长、释放偏移和缩放上限（`null` 表示无上限），按[攻击时序](../../research/cases/07-action-timing-and-animation.md)缩放。
- [接战与范围选敌](../../../packages/battle/src/content/enemies/common/targeting.ts)分别处理阻挡者直选、圆形范围内地面目标的仇恨排序。弩手、隐形弩手和隐形术师受阻切换近战，Dor-β号复制体和家族灭迹人受阻仍使用原远程攻击。
- 各家族按合并后的免疫配置在入场时安装耐久的标准免疫。支持沉默、沉睡、眩晕、冻结、浮空、恐惧、诱导、麻痹和战栗免疫，关卡覆写可增减这些资格。其他开启的免疫配置在参数入口拒绝。

## 飞行与受选层

- 出兵动作按[路线](../../architecture/level.md)提供 FLY 运动模式。本体以 AIR 参与受选和阻挡，允许空中阻挡者接战，通常的地面阻挡者无法拦截。受阻后的攻击由实际模式决定。[妖怪](initial/yokai.md)沿用攻击周期改为直取阻挡者，[遮天面包机](act47side/flying-toaster.md)停用下投并切换接战。
- [转向参数](../../../packages/battle/src/content/enemies/common/movement.ts)取自实际 MoveController。妖怪三型、法术大师两型、先兆者两型、御4 和寒霜使用 20 和 100。萨科塔之翼、节日气球、护障两型和远眺使用与普通步行相同的 8 和 10。转向参数不决定运动模式。
- 飞行和受力分别装配。运动学刚体仍可查询、修正重量，受力限制阻止进入失衡。[纤核漂游者](act34side/nucleus-drifter.md)使用动态刚体，另有失衡免疫。飞行敌人同样使用二维命中圆，未模拟飞行高度。
- [MKII 验收](../../../packages/battle/test/content/enemies/initial/yokai.test.js)区分远程单位身份和直接近战伤害途径。[先兆者验收](../../../packages/battle/test/content/enemies/main-08/imperial-artillery.test.js)覆盖定点延迟群伤，[萨科塔之翼验收](../../../packages/battle/test/content/enemies/act42side/sankta-wing.test.js)覆盖一次性半血自惧。

## 已验证的出兵入口

### 普通关卡与集成战略

下列 21 张图各选指定波次动作独立编译，索引从 0 起算，随机种子 1。24 个动作各实际出生 1 个对应 ID 的步行单位。大鲍勃另在出生点接战，无防御阻挡者受到 1,900 点物理伤害。

| 原表 | 波次 / 片段 / 动作 | 敌人 |
| --- | --- | --- |
| [a001_06](../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/a001/level_a001_06.json) | 0/0/1 | 大鲍勃 |
| [main_03-04](../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/main/level_main_03-04.json) | 1/0/1 | 萨卡兹百夫长 |
| [hard_06-03](../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/hard/level_hard_06-03.json) | 0/2/8 | 雪怪小队破冰者 |
| [main_01-08](../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/main/level_main_01-08.json) | 0/4/1 | 弑君者 |
| [main_01-11](../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/main/level_main_01-11.json) | 0/1/1 | W |
| [rogue3_ev-9](../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/roguelike/ro3/level_rogue3_ev-9.json) | 0/2/1、0/2/3、0/9/0 | 迷路的巨像、“遗弃者”、喷气人 |
| [rogue5_b-7](../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/roguelike/ro5/level_rogue5_b-7.json) | 0/0/1 | 矩兽 |
| [rune_09-02](../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/rune/level_rune_09-02.json) | 0/0/1 | “庞贝” |
| [main_02-10](../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/main/level_main_02-10.json) | 1/1/1 | 碎骨 |
| [memory_christ_1](../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/memory/level_memory_christ_1.json) | 0/1/0 | 鼠王 |
| [rogue2_b-10](../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/roguelike/ro2/level_rogue2_b-10.json) | 0/0/1 | “墓碑” |
| [camp_r_01](../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/campaign/level_camp_r_01.json) | 7/1/17、7/3/13 | 腐败骑士、凋零骑士 |
| [rogue3_b-1](../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/roguelike/ro3/level_rogue3_b-1.json) | 0/3/0 | “邪魔的利刃” |
| [rogue3_b-2](../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/roguelike/ro3/level_rogue3_b-2.json) | 0/1/0 | 陷落雪祀 |
| [rogue3_b-3](../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/roguelike/ro3/level_rogue3_b-3.json) | 0/2/0 | 纠缠藤蔓 |
| [memory_demkni_1](../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/memory/level_memory_demkni_1.json) | 0/0/0 | 杰斯顿·威廉姆斯 |
| [rune_14-01](../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/rune/level_rune_14-01.json) | 0/5/3 | “复仇者” |
| [act14side_08](../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act14side/level_act14side_08.json) | 0/0/0 | 锏 |
| [rogue6_c-6](../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/roguelike/ro6/level_rogue6_c-6.json) | 0/1/0 | 扎罗，“狼之主” |
| [act12d0_08](../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act12d0/level_act12d0_08.json) | 0/4/0 | “巨大的丑东西” |
| [act16d5_ex08](../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act16d5/level_act16d5_ex08.json) | 1/0/0 | “自在” |

出兵回放使用原始路线、延迟、等级和覆写，保留地图尺寸、高低地和通行掩码。验证夹具默认跳过关卡符文、预置单位及地图附加规则，未支持的特殊格按普通地形处理。此处只验证所选出兵动作，完整关卡装配仍受[关卡约束](../../architecture/level.md)限制。

其中 `act12d0_08` 保留原图 10 株巨蕈，“巨大的丑东西”出生后再推进 80 秒，剩余 8 株巨蕈和 2 个木桩。`act16d5_ex08` 保留 13 个晦明地块及切换格。`act14side_08` 的冰面按普通格处理，暴雪设备与 `rogue6_c-6` 的血债控制器未装配。锏和扎罗各自的联动通过独立注入标记或装置验证。

### 卫戍协议友方单位

[炎佑](act1autochess/yan-guardian.md)、[不眠雪山](act3autochess/sleepless-mountain.md)、[一个小节、一个乐部](act3autochess/leithanien-summons.md)和[模拟宝藏](act3autochess/simulated-treasure.md)均按等级 0 构造。通过敌人目录取得 Definition 后，由召唤方传入位置、无出口路线和需要的盟约 Hooks，按普通 Unit 入场。它们使用友方阵营，无干员职业与部署卡，不登记敌方等待、击杀或出口扣血。[沙盒](../../../apps/sandbox/README.md#友方支援)使用预置单位验证单局行为。盟约资格、归属、计数、奖励和跨战场处理属于模式调用方。

### 卫戍协议历史样本

使用卫戍协议非教学关卡的原地图、路线与选定出兵动作。动作索引从 0 起算，均取首波首片段。下表只统计选中入口的出生数量。

| 关卡 | 入口 | 观察到的出生 |
| --- | --- | --- |
| `01` | 动作 2 | 妖怪 2 |
| `03` | 动作 3 | 寒霜 2 |
| `escaped_single`、`escaped_multi` | 各自动作 0、7 | 每关妖怪 5、法术大师 A1 5 |
| `h07_04`、`h07_04_s` | 分别为动作 20、10，路线按 MOVE 解析 | 各有盐风主教昆图斯 1 |
| `h07_01_s` | 显式触发 `boss_summon_enemy` 首阶段 | 妖怪 1 |
| `h07_07` | 动作 16–19 | 冰爆源石虫 8、游击队盾卫 4 |
| `h07_09` | 动作 16、17 | 恶尘源石虫 4 |

两张昆图斯原图均按 `dslily_dstnta` 分支顺序激活四个预置别名，七个阶段依次激活 1、1、1、1、2、2、4 次。两关都将物种爆发的初冷与续冷覆写为 999 秒。见[隐藏预置激活](../../architecture/level.md#隐藏预置激活)及[关卡验收](../../../packages/battle/test/content/level/create.test.js)。

`h07_06` 与 `h07_06_s` 仅在 `enemyDbRefs` 引用三件装备，不能据此增加出兵动作。[阿利斯泰尔](act37side/alistair.md)在战斗中投放[装备](act37side/londinium-equipment.md)。

[沙盒首领战](../../../apps/sandbox/README.md#首领回合)使用终极模拟的生命上限。其余属性和技能保留关卡覆写。矩兽、两版鳍与两版铳的右路由关卡分支出兵，左右两体的生命联动由沙盒处理。单独构造这些敌人时各自结算。两版胄和强化管的不死由敌人天赋提供，沙盒在受伤后检查最后 1 点生命并结算退场。

另在 47 张非教学原图上选择特殊攻击及多能力敌人的 319 个波次动作，并分别显式触发 32 个 `boss_escaped_walk` 分支入口。共观察到 1,055 次出生，覆盖 11 个 ID，均与选定入口的数量及运动模式一致。分支按测试显式触发，未运行首领。

派生、复生与特殊生命另在 18 张原图回放了 34 个波次动作，显式触发 4 个分支入口。共观察到孽罪奇美拉 47、余音 10、堂皇 4、复核洋流使者 15、假想敌再生 4，合计 80 次出生。各入口数量和移动模式与编译结果一致。

另按[出兵随机组规则](../../architecture/level.md#出兵随机组与-pack)补跑以下入口，数量单列。无随机组的权重 50 不触发抽取。

- `h02` 至 `h06` 首波首片段的[枯朽前锋](main-14/sarkaz-decayed-vanguard.md)动作依次为 5、6、9、11、10，实际出生 3、2、2、2、1 个。
- `h01` 至 `h06` 首波首片段的孽罪奇美拉动作依次为 7、4、8、10、13、12，实际出生 1、1、3、1、2、2 个。
- `h08_03` 首波首片段动作 1 的弦和动作 18、19 的余音均属组 `local`、Pack `1`。卫戍首领战在[组装场景](../../../apps/sandbox/sandbox-prepare.mjs)时按原生代码逐条加入本地动作并去掉组和 Pack，保留全部三条。通用主线若直接编译原始组，落选动作会移除同 Pack 的其余条目。

公共验收见[参数继承与覆盖](../../../packages/battle/test/content/enemies/parameters.test.js)、[行进与接战](../../../packages/battle/test/content/enemies.test.js)和[出兵编译](../../../packages/battle/test/content/level/route-schedule.test.js)。
