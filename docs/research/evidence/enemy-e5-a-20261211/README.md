# E5-A · SPECIAL/REBORN 非9xxx 前14家族（2026-12-11）
 
卫戍协议 act3autochess/V3_1_1，非教学。范围20题定ID：1000_gopro_2，1006_shield/_2/_3，1010_demon/_2，10124_uashld_2，1045_hammer/_2，1046_agent，1061_zomshd，1071_dftman，1072_dlancer，1103_wdkght_2，1104_lfkght/_3，1116_liprr/_2，1118_lidbox_2，1119_vofsd（各加 enemy_ 前缀）。无实际个体派生新敌人/弹道。
 
- [tables.json](tables.json)：镜像 revision 9a71210244df6a1db918b9637a43418c4727a5fd，完整图鉴、DB、非教学活动 ID 选择点、相关队长和随军、追加词条3_4_e、模式排除、96个关卡JSON（60主目录含 lookup，36子图），52题定DB引用，36实际 SPAWN；1000_gopro_2/1006_shield_2 静态 level0/no overwrite（同主地图及子图不是运行时同一批数目）。19 ID有活动登记或追加（1072明确全11非教学mode禁用），1006_shield_2仅静态。盾卫矿工/指挥官、囚犯禁闭装置及萨卡兹刀兵 atk_scale 的本模式数据扫描均未见其关联标记/生产者。活动动态生成等级和实际 XLua 未验证。
- [config.json](config.json)：当前 Manifest 26-11-27-15-08-30-14016618 实际选择 enemy packages 2/3/4/5/6/27/base_0，Holder cb7c54，读取196行为组件、19模板，解码/解析失败0；CAB/PathID/层级/原始对象 SHA256、模板索引与来源指纹。纯表现组件省略。含 byte-preserving reader，防止 common:928 枚举被解释为布尔。
- 1000/1006诸型、1010两型、1046均常规近战。1061 DB HPregen200/s，无复生。1045两型 EnemySkill PathID -600685495124112062 / 6877293034306024377，技能近战 -4791130449070011070 / 6362300400716035001，spCost=2、DB stun7s、可沉默（stun alias见 tables）。1071实际 Passive 8094211562964723813 使用 e2c_frozen_atkscale（Holder142），BB 缺 atk_scale（DB talentBlackboard=null、组件无值），普通 fallback 默认1；同版本 [AtkScaleUp #100351 读取缺键默认](../snow-hunter-attack-scale-20261209/README.md) 已核，不误作雪怪1.5。静态没有排除运行时写键。
- 10124 身份 tauntLevel1，Holder3095 使用真实 SelectNearestMcreep 2735688412522087707，在交战标记<3时选 enemy_mcreep_able_to_be_blocked 敌对地面单位，Holder3094 双方普通 UNMOVABLE、源计数+1、移除资格标记、结束恢复并退层。该关联与真实出入阻挡计数不同；本模式未发现矿工 enemy_3010_mcreep、指挥官 enemy_10125_uacomd/_2、相应标记的生产来源。Holder3085 event10 只在 enemy_uacomd_extra_power 时 PHYSICAL_AND_MAGICAL ×0.6；非盾、非真伤减免。1072 Rush -5306188614636062196、FirstAttack 390334512156719628，Holder133–137 用 STUNNED/UNMOVABLE/blocked 触发器和普通速度层，额外伤害使用 MOVE_SPEED×600 PHYSICAL MELEE，ignoreForSp=true。因本模式全部 mode inactive，不据此增加 Core 契约。
- 1103 GlobalAura 6251082140532991588、Validator -2907388046100339100，Holder182 ON_OWNER_KILLED 在受方真正死亡时向来源加 ATK+10%、ASPD+5 的独立 STACK（上限10），Holder183 ON_BEFORE_ATTACK 达上限切真实 Rage mode1；无需将 REBORN 主题标签误作复活本能或按退出/击杀者归属计数。现有 entryAura、unit.removing(DEATH) 合法表达。1104两型 RebornTalent -5760119191193231834 / -8910633052868257962：5s、20%、1次，唯一个真实 mode，原生 #79909 无效索引直接返回，不新建第二形态；原生普通复活沿 [Case11](../../cases/11-damage-apply-and-hp-application.md) 与 vitality.md §同实例假死政策。其技能排除已 lfkght_s[weaken] 目标、全图敌对最高攻、ATK final scale .5、25s持续，学徒25s／泰特斯10s CD及初始CD；不与偷取/标准虚弱强行同组。
- 囚犯四型 1116/_2、1118_2、1119：Default / R / L 三个真实模式。Holder384 启动创建4层计数，Holder385 ON_BEFORE_ATTACK 排除有效 PALSY 后消层，剩1切 R；Holder414 0.05s 警示，Holder415 下一 ON_BEFORE_ATTACK 消层切 L。初始ASPD-50，解放ATK+50%，拳师穿透80%，强壮RES+40/HPregen150/s。PALSY 是真实麻痹层状态非 PALSYING；已存在有效查询，不将其误作实损命中计数、释放成功回调、消耗弹药或 #21 同击释放后二次门禁。当前静态分支下该事件在施法**之前**，不是只在命中时执行。
 
## 定向原生
 
需要区分：无效复生形态索引是否产生新形态；囚犯 ON_BEFORE_ATTACK 是施放前还是输出/命中后。当前 DLL 814b3bc4…、metadata b441c2bc…，精确指纹见 [native-methods.json](native-methods.json)。普通 native 非 XLua。
 
- #79909 Unit.SwitchMode 0x180b49958–6b 负索引或 >=数组长度返回。
- #79121 Enemy.AttackWrapper.Cast 0x180b0087e 和 #79144 Enemy.CombatWrapper._DoCast 0x180b04ffd 调 Enemy.OnBeforeAttack，之后才尝试 EnemySkill.CastToTarget 或普通 Cast（0x180b008d1、0x180b0091f、0x180b05061、0x180b050ab）。#78794 读取当前天赋并获取 BuffContainer；#66693 Buff.OnBeforeAttack 以 0x1a（26）检查 action valid 与运行事件。必要连续段、来源方法/地址选择见 JSON。结论不穷尽所有特化攻击路径、同帧 mode 黑板覆盖或动画。
 
## 复跑
 
仓库根，同一镜像及安装客户端。其他版本重新定位，不沿用方法编号及 PathID。
 
```sh
python docs/research/evidence/enemy-e5-a-20261211/extract.py --out /tmp/e5a-config-replay
# 使用已有 capstone 的锁定环境，或同版本 capstone 的 Python 环境
python docs/research/evidence/enemy-e5-a-20261211/extract-native.py /tmp/e5a-native-replay.json
python .agents/skills/arkbattle-native-research/scripts/archive.py --batch docs/research/evidence/enemy-e5-a-20261211
```
