# E3-A · 卫戍主题敌人（妖怪至底海滑动者）

2026-12-11。题定11家族16 ID。原表 revision `9a71210244df6a1db918b9637a43418c4727a5fd` 与 26-11-27 hot manifest。静态配置、普通 native 路径；不宣称运行时热更或实机。

## 选择范围

- [tables.json](tables.json)：原表 EnemyData 全等级、图鉴、act3autochess V3_1_1 非教学活动 exact ID 引用、特殊敌/附带普通与精英池、词条、inactive 模式。关卡为 59 顶层非教学 battle JSON + 1 `level_autochess_enemy_data.json`（静态覆写模板，不当成实际出生关）。另存实际 enemyDbRef、引用同 key/alias 的 SPAWN action 及其他 ID 叶匹配；没有把图鉴的关联敌人强行视为卫戍伴生。
- [config.json](config.json)：active manifest 选定六 Enemy prefab bundle、实际 MonoScript CAB+PathID、216 gameplay/相关组件（0 decode failure）、7 实际弹道键、递归模板依赖15（Holder 6070581171229484677，hot cb7c54）、DB alias `fear`。enum bytes 不折叠成 bool。真实组件要看 Enemy/UnitMode 与 Ability 的指针关联，非所有同根 MeleeAttack 都能执行（妖怪、御4、寒霜实际 EmptyCombat）。`projectile_lazerd*` 是法术弹，不以外观推激光区域。
- 普通静态波次：妖怪 47 关、283 SPAWN action；法术大师A1 2逃离关、2 action；寒霜 45 关 EnemyDBRef、其中13关（普通/困难/逃离关）实际 25 SPAWN action；其余13 ID 没有静态出生 action。三者都是 DB lv0、无局部覆写。静态模板灼藤的 DB lv0 ATK=400 为实际覆写条目；不把其余图鉴关联进攻者推入本模式。灼藤、集团军重型火炮、帝国炮火先兆者在 mode_multi_funny/normal、mode_single_funny/1–8 inactive（高阶 mode 未禁或另有词条），不能把入池等同每模式生成。

## 机制锚点

- 卷心籽 `-7731246672603007823` 装 can_burn（Holder1891 event2 每 .2s）。灼藤 Aura `-618746062280957989` 用 FilterBuffTargetValidator `4761450483504340955` 的 can_burn 过滤给 burn_mark；卷心籽触发 onfire 技能，Holder1890 event1 切模式1；触发失败走直接切模式的后备。onfire 实际 BuffDuringCastingFixed `-2817257613924322127` raw flags11 DISARMED、18 FORCE_DISARMED，后者属于已有 #9（见旧枚举 ../b4-chain-medic-20261211/native.json）。Mode1 BslimeTalent_1 `1578413523431306417` 给死亡法伤弹，Holder290 event3 先检查非 SILENCED；不是在普通形态死亡也爆。灼藤 Holder1887 event2 增强 ATK（2/50s，.1s 更新参数），首次攻击 Holder1886 event0 排除首目标作法伤与 FIRE 元素独立 AOE（x-4），Holder1885 event22 结束首阶段、更新后续普通 EP 比例，技能/标记/范围/状态归具体 Content。
- 翼/眼 HpRatioToggleChecker `917933022965558978`、`4766941725039842555`（0–.5，toggleOnce），实际 Holder1944/1918 event0 施5s速度倍率1.5及 DB alias fear。该 alias raw FEARED（并非 FEARED_PRIVATE），Holder5837 为 AddFearTargetTiles/RemoveFearTargetTiles，现有 FEAR 同源重合 fallback 和时间抵抗足够，不立新恐惧类型。
- 眼实际 RangedAttack `6487000692604785915`（_atkScale=0）给 `hlegle_a[steal]`（Holder1911 event0），先查剩余弹药，非弹药/零弹则 AdvancedApplyDamage，否则 AmmoSkillCountModifier 扣1。**不能把 _triggerConsumeEvent=false 判成静默扣弹**：见下述普通 native 分支。它不触发 #17 部分免耗/0名义量缺口。
- 火炮实际 RangedAttack `4550374473145518895`，命中 Holder3099 event0 先查来源存活、_emit projectile_enemy_uacann_range，动作覆盖 Empty、独立派生 buff `uacann_ma[range_damage]`（Holder3084 event2，1s 固定150法术伤，非环境/skip）。实际 AuraHitBehaviour `-5815978423180219213`、SimpleProjectile `459261829169065139` 区域半径1/时长3黑板，离开/停止清子 Buff。GroupTrigger `7120852767877237551` 先有 buff 条件 `8224271393666632495`；名为 enemy_uacomd_extra_power、筛 enemy_mcreep_self_mark 的优先路径真实绑定（图鉴关联指挥官不是本模式 pool；未发现相应 companion/地块产生者）。剩余 DOT/选人属既有 Content 组合。
- 两先兆者实际 SecondaryFilterAdvancedSelector（-1308437885939022469、-1801223215149947333）额外过滤标记 `mark_neutral[effect]`；配置攻击 2.0 半径、物理弹 `projectile_enemy_emppnt`。扫描两被动模板 empty，无战斗事件，场内标记产生者未发现。无额外可证 Core 契约。
- 御4/寒霜 AuraAbility（5594125593128817881/-7453437332257435857）附其 SilenceableTalent，并明确离开或 detach 去子 buff；DEF+300 / ASPD multiplier -0.5；两形底海滑动者实际普通 MeleeAttack _elementDamageType=1、DB ep ratio=.15，既有单次 HP+EP 命中组合即可。

## 眼·外部扣弹定向验证

为了区分配置的 false 与真实计数通知，仅核对普通 native：`AssignAmmoSkillRemainingCountToBB.Execute` #99368 检查 Character 与 CastSkillWithLimitTimes 实际存在，调用 get_remainingCount；`AmmoSkillCountModifier.Execute` #102101 在 0x1811dc43f 置 r12d=1，0x1811dc718..dc767 取正额1并 movzx r8d,r12b，将 true 传给 CastSkillWithLimitTimes.ConsumeEventCount；_triggerConsumeEvent 在实例 +0x46，**仅本方法 discard 分支** 0x1811dc777 读取。#75096 0x1809e08e3..0908 传同 bool、count 到 #97533，后者 +0x48 是 m_eventCount；0x18106384f 写计数，0x181063852..865 在 true 且新计数大于旧计数时调用 OnEventCountConsumed（#97536），0x181063885 达满设 readyToReset，随后持久同步。这个入口不读取 m_notCountNext。与 [Case09 普通免弹计数](../../cases/09-skill-mechanisms-and-requirements.md) 区别；当前 Core 的正常 active AMMO.consume(1) + check 足够表达普通当前活动期的被夺，不能再扣1并静默。剩余数读取不主动判断 isAffecting，具体未激活技能的计数器初始化/剩余数和特化技能的正余弹资格未彻底闭合；不以此静态片段推出通用场下/未激活弹药机制。

[Native methods](native-methods.json)、[tails](native-tail.json)、[types](native-types.json) 各自有 DLL/metadata 指纹、方法 identity、字段偏移和已选择实际指令/区间哈希。未保存无关长共享地址别名，未核 XLua。

## 复查

从仓库根目录，选择 active manifest 同名热更优先：

```sh
batch=docs/research/evidence/enemy-e3-a-20261211
python "$batch/extract.py" --out /tmp/e3a-config-replay
export PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId"
python "$batch/extract-native.py" /tmp/e3a-native-replay
python .agents/skills/arkbattle-native-research/scripts/archive.py --batch "$batch"
```

未修改 Core/Content/测试或运行构建测试。
