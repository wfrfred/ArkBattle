# E3-B 卫戍主题敌 · 水蚀、器伥、元素与持续伤害

2026-12-11。固定镜像 revision 9a71210244df6a1db918b9637a43418c4727a5fd；act3autochess/V3_1_1。调查选定11家族20题定身份，附7个实际器伥死亡召唤伴生，3弹道及 m08 深水控制器；不计随队配置为额外召唤。仅静态数据/Prefab/Holder；未执行游戏、XLua 或项目测试。没有新的独立 Core 候选。复用已有原生 Case11、Case18、Case19、Case25、Case27–29、Case38、Case109、Case110；本批未额外反编译。

## 复查

从仓库根目录执行：

    python docs/research/evidence/enemy-e3-b-20261211/extract.py --out /tmp/replay-enemy-e3-b
    python .agents/skills/arkbattle-native-research/scripts/archive.py --batch docs/research/evidence/enemy-e3-b-20261211

extract.py 复用 E1-B extract_prefabs 与 targeting-pipeline 的 byte enum decoder（common:928 保留枚举值）。所有原始输入、两个 manifest 版本及选中 entries、源路径 SHA256/MD5、实际 Script CAB/PPtr 与对象 SHA256 见 config/tables。当前 hot manifest 26-11-27-15-08-30-14016618 从 base 读取敌包7–11，从 active manifest 选择弹道、技能包、Holder cb7c54；同名热更存在时优先。解码结果为按完整根名选择的实际行为组件（包括 fieldless scripts）、排除纯视效及刚体字段，以及从实际组件、DB 黑板引用递归选中的15个模板。不是完整 Bundle 或完整原生实现。297行为/必要组件，0失败。96非教学顶层及子关；全26+1个ID（20+7）在其内零静态命中、活动实际引用及 inactive 列单独保存。

## 核心对象选择与事实

- tables.json：每题定及伴生 handbook 与完整 DB level0；活动主题池/随队/追加词条与反向引用，11个 mode 的 inactiveEnemyKey。96个关卡的指纹及精确ID结果；m08 与3子关的 deepseaTile 和 trap_042_tidectrl(skillIndex=2) 直接位置，原表 sktok_tidectrl_3、x-5 与镜像事件名。
- config.json：enemy_1158_divman 的实际 PassiveBuffAbility −1068862692527589419、Invisible ToggleablePassive −6341590017735739435、Checker −2332614211841181739；两水手 Drown 8157947958204844880/−6009384682090563283 与 StunCombat −2671254397330568368/3349853529335429421。sktok_tidectrl_3 Enemy Aura 3698421838164534390 与 All Aura 3881496028642223222 分别登记竞争的 sea_drown[enemy]（under_sea）和独立水中 marker buff_sea；Holder283/579/580/335/595。引用 [Case38](../../cases/38-damage-classification-and-permissions.md) §2、§4，生产 damageWithoutModify 不等于 flag16 初始 FIXED。现有 DEFAULT 竞争及水地形 Content 可表达免疫与在水状态的拆分。
- 控潮术师/领潮员普通 RangedAttack，真实 SelectorHitBehaviour 1098461281263015921/ConstBoxRange −5895143073290201103；x-5 中心上下左右，单次抵达溅射侵蚀。1229 王庭军两型 MeleeAttack −2637252729423391444/−3783052700568954886，法术＋凋亡。DB 攻击元素比率 .8/.37，不依赖实扣。
- 1195/1197/1199/1207 的 DeadSpawn Ability 与 Holder847/848；实际 companion roots 1196/1198/1200/1208 全7个为 PropLikeEnemy，无 combat 且模式/伤害类型限制开关 false。参 [Case11](../../cases/11-damage-apply-and-hp-application.md) §4、[Case109](../../cases/109-stronghold-enemy-mechanism-contracts.md) §1；同一正例卷轴 PathID，普通提交负向实扣1，非次数盾或改原计算。沉沙计数事件22=ON_OUTPUT_ATK_OR_HEAL、17=ON_ABILITY_FINISH，死亡最低1件，派生规则与 Content 计数及既有调度组合。
- 1234 深溟巢涌者两型 Aura 1465980630809984564/8310179812074153123 与 Holder1107 1s法术源伤；Passive EpDamage 经1104/1103 源 HP output 触发独立神经EP；Buff 具有 overrideKey sluggish、priority1 与状态抵抗。参 [Case19](../../cases/19-effect-selection-and-immunity.md) §停顿例外，已经实现的 sluggishImmunity DEFAULT 竞争足够，非迟钝。
- 1267 枯朽战士两型 BslimeTalent_1 −7591895053159051199/−7669587496803792221、Holder290；实际 projectile_enemy_nhpbr_polluted SimpleProjectile −8925220735855542449 独立来源生命周期、HitBehaviour 3715309180913073999、附着者离开或弹体停止去其 Buff。Holder2866 CheckHeightType LOWLAND／其他读取50/25，普通真实伤害、非LOSS或ENVIRONMENT；参 [Case18](../../cases/18-projectile-source-and-target-lifecycles.md)、[Case38](../../cases/38-damage-classification-and-permissions.md)。记录 DB范围2、默认Collider1.7，未单独核范围加载，不能把默认当最终。
- 1270 逐腐兽两型 MeleeAttack −5786264180285557995/−3242941738379383067 实际附 Holder2846，event2 NoSourceDamage(MAGICAL, isUndeadable=true, setOriginalSource=false)，event6 IsHeal→FinishBuff。非致命仅本笔， [Case11](../../cases/11-damage-apply-and-hp-application.md) §skip 说明普通归零前拟写值保底；[Case29](../../cases/29-hp-and-ep-healing-settlement.md) §2 说明普通治疗 isHeal 分类及通用接收时点，非实回复量/自然回复。现 vitality.lossCommitting 可用精确请求 scoped hook 表达，不修改伤害接收量或常驻不死；HP Healing.beforeReceive/hp.increase.receiving 可结束精确 Ref。无需新增公共契约。

未闭合：inactive 是否过滤所有生成入口；动态等级/覆盖/收益；范围加载桥（1234 DB1.6 vs prefab .5，1267 DB2 vs prefab1.7）；水域同步及单帧时序；沉沙 DB 黑板 capitalization；特殊治疗零输入／取消准入。以上不作为新缺口证据。
