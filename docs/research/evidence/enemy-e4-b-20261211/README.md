# E4-B · 主题敌人池 B 中段（2026-12-11）

范围 `act3autochess/V3_1_1` 非教学；14 家族 23 题定敌 ID（1172 石像至 1381 访问团）。固定镜像 revision `9a71210244df6a1db918b9637a43418c4727a5fd`。不计主题随队为个体派生；本段实际变形均同 Unit mode，未查到独立新生敌。十个实际弹体选择根名在 config.json；没有反编译新增，已回答同类战术区别的原生证据直接复用。

- [tables.json](tables.json)：23/23 图鉴和 DB 等级完整摘录，活动主题池/随队/追加词条、非教学 mode inactive 与收益项；96份顶层及子关（含共享 lookup、60 顶层）指纹，直接 ID 命中仅 h07_11 与 h07_11_s 的 enemy_1299_ymkilr_2，level0/no override，前者4个、后者2个 SPAWN；余无静态 DBRef/直接出生。相关环境系统、冰淇淋机、复仇黑手、石柱敌及相关 marker 的字面筛选零命中（不证明外部动态程序永远不会安装）。
- [config.json](config.json)：当前 manifest 所选 26-11-27-15-08-30-14016618 的敌包 8/9/10/12/13/15、弹道 c4ef20、Holder cb7c54（hot 优先），480 个选区行为/必要组件、0失败/0未解析脚本 ，40 个模板的直接依赖闭包。来源/对象 SHA256、PathID、Script CAB 及实际选择条目。使用保留 common:928 byte enum 的 decoder；排除视觉及刚体组件，保留实际 Mode 和可供判未使用的 Ability。
- 守墓石像两型 RebornTalent 4793767083858546189 / 5612858579465947764：一次，mode1、20% HP，保留折射与特定石柱受击标记；Stone mode 无 combat，PassiveBuffAbility -4961426696699949555 / 5508266101098433140 raw flags [3,22,8]、immune[25]，`BLOCK_FREE`、`UNMOVABLE_PRIVATE` 属 Case109/#9 实际生产者。Holder950 到期触发切飞技能→949 mode2、两种 ChangeMotionMode 节点（prefab active buff BB motion=1，而节点文字缺省 WALK，非直接宣称落地）。现同实例复生/属性/有效层与寻路组合，沿 Case11、Case15、Case109/110。
- 伙友卫队/精英与影刃精英：实际配对由 mask 筛的相互 Aura、Holder946 随配对 Buff 真实进入/离开执行或中断 traitAbility；多来源重叠以实际 marker 资格而非一对一固定跟随处理。折射+70 RES 可沉默，卫队 taunt DB1、近队友 ASPD debuff -30，影刃隐匿 raw9 及近队友 BAT-1.3。没有真实召唤或新公共契约。
- 冰原卫法者/御法者：BslimeTalent -7370592679309416085 / 8585012758318700661 死亡弹 `projectile_enemy_krgrg`，ground/all-side hit，Holder998 对阵营/对象走敌→我 e2c_cold 或我→敌 c2e_cold，标准配对 Holder979/980 及 DB alias，Case100/#20 生产关联（非定向清洗消费者）。不以图鉴所谓距离比例当位移采样：实际被动 1790842599870294379/2782804393161807989 安装 Holder999，周期检查失衡状态及 krhrg_blood marker，开/关 Holder282 `NoSourceDamage(PURE, damageWithoutModify=true, setOriginalSource=false)`，无 DamageByDistance 或 m_totalMoveDist 读取。DB 80/50、间隔0.066，Prefab checker默认1s；未独立核黑板覆盖桥。同[弧光锋卫静态反例](../forced-motion-20261118/README.md#移动距离伤害)，非 #22/#23；伤害语义沿 Case38。
- 寻路者三型：DB 最大/初始 SP=1/1、2/2、1/1，increment=0；实际 mode1 HeadShot 检查 SP（Holder738/742）、动作 event4 Holder741 forced ModifySp -1。即使 UI 呈弹药，也不是干员 AmmoSkillCountModifier（非 #17）。阵地破坏者、信使的 Holder739 普通额外法伤只以 TAG_TRAP_WPNSTS 筛选对象，未发现本模式冰淇淋机。信使 RangedAttack -4768281528202837353 实际 `disarmed_and_cant_use_skill` DB alias=DISARMED+SILENCED、duration15s；selector -2173667084663733609 secondaryFilter 3、buffKey disarmed、withoutThisBuff=1，非仅检查 SKILL_NOT_ACTIVATABLE（其他 flag 字段不据为实际安装证据）。沿 Case33 的二次优先规则，不新增 FORCE_DISARMED 身份。
- 家族灭迹人两型默认隐匿（只因阻挡关闭、1s恢复），Holder2534 `vgctrl_s[aura]` 才进入清算增强，非无条件卫戍自带。山海众两型隐匿（攻击或阻挡禁用，3s恢复），Holder2672 设置/检查 marker 且查 INVISIBLE 免疫，实际 InvisibleCombat 独立能力释放后清 marker、200%攻击；h07_11 两关确有本体。
- 狂暴凶豕兽根 -2677480372486165582 blockVolume=2，Rush -4181249087072588878 轮询控制与重置，Holder1350–1357 3s前置→0.333s移动速度加成、阻挡首击模板读取当前 MOVE_SPEED×600 再结束 rush；Crash Aura -8046146829581440078 以 RootTileValidator 检查低地对象及 SOURCE 的 IfEnemyIsMovingBySelf，读 MOVE_SPEED×800。沿 [Case15](../../cases/15-locomotion-native-semantics.md#水手重艇与凶豕兽的冲撞) 当前 native 101644→77672 与项目 [isMoving 政策](../../../architecture/navigation.md#locomotion)，外力失衡和历史速度不算自主运动；可用现 Locomotion、Aura、Action/Effect 后继，非新运动接口。
- 三乐团两型：实际 switchMode 依 env_008_act29side_audio_type_switcher（Holder1562/1563 start absent self-finish）；未见本活动配置系统，默认普通机制仍有效。圆号手 2 SP 解锁双目标，Holder1546 普通攻击 +1；管乐家 Holder1542 无阻挡时 FINAL_ADDITION ATK+30/max30 层，1541 清层，沉郁另晕；鼓手两次普通攻击蓄 2 SP，AOE Holder1538/1539 法术圆半径2/3，未将外模式激昂范围作常态。访问团新兵/老兵实际仅普通 MeleeAttack；图鉴/DB/组件均不绑定特殊能力（主题标签不证明自有技能）。

## 复跑

从仓库根目录执行：

    python docs/research/evidence/enemy-e4-b-20261211/extract.py --out /tmp/e4b-config-replay
    python .agents/skills/arkbattle-native-research/scripts/archive.py --batch docs/research/evidence/enemy-e4-b-20261211

静态数据与已有普通原生案例足够确定契约；未测 XLua、实机、构建和测试。不新增独立 Core 编号。
