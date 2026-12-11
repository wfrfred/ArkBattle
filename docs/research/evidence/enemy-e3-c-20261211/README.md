# E3-C · 主题敌人池 A 后 11 家族（2026-12-11）

范围固定 `act3autochess/V3_1_1` 非教学：`enemy_1272_nhtank/_2`、`enemy_1275_dwlock_2`、`enemy_1288_duskls/_2`、`enemy_1292_duskld`、`enemy_1305_mhslim/_2`、`enemy_1355_mrfly/_2`、`enemy_1407_hummbd`、`enemy_1433_dsbasi/_2`、`enemy_1439_dslntf/_2`、`enemy_2021_syfish`、`enemy_2025_syufo`，共11家族17 ID。逐火余烬实际同实例 mode1，非额外敌定义。主题搭配为其他题定 ID；关卡／活动未查到赘生甲壳、原封阻物、燃烧芦苇标志或装置引用，不由旧地图机制外推卫戍实际能力。

- [tables.json](tables.json)：固定镜像 revision `9a71210244df6a1db918b9637a43418c4727a5fd`。17 ID 图鉴/DB，非教学活动池/特殊敌搭配及七个实际追加敌效果，60份非教学顶层关卡 JSON（含 lookup）。三个战车关卡 Ref（level0/no override，无直接 SPAWN）；共享 lookup 的 1288 两形、1292 关闭芦苇 talent，1439 普通行 ATK400/神经倍率.05，其余引用是 1437 两形派生黑板（不是本掠食者自带复活）。记录 x-5 范围、实际 DB 别名及镜像模板事件名，原始来源指纹，负命中仅限此次字符串范围。
- [config.json](config.json)：安装 manifest `26-11-27-15-08-30-14016618` 选中的敌包11/12/14/16/17/19（同名 base）、Projectile c4ef20 与 Holder cb7c54（hot）。313 个选区战术组件，无读取/解析错误；实际 GameObject 层级与 MonoScript/PathID/原始对象 SHA256，视觉组件排除，保留未绑定的 Ability 以和 UnitMode 交叉辨别；20个实际 Holder/DB alias 依赖模板闭包。byte-preserving decoder 避免 common:928 enum 压成 bool。未核 XLua、未运行游戏。
- [native-types.json](native-types.json)、[native-methods.json](native-methods.json)、[native-tail.json](native-tail.json)：只针对术师锁链的目标保持/切断以及分摊伤害与正常重复打击的区别取证。当前 DLL 指纹 814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81，metadata b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084。
  - 王庭军精锐术师真实 lasso 5393806088977714033，life/linkDuration8，_keepHitTarget=1、_splitDamage=1、_maxHitTimes=-1、_keepAlreadyHitTime=1。#73240 0x180960f84..fb5 保存唯一 linkTarget；#73205 0x180960b02..b19 依 _keepHitTarget 向锁定目标反复尝试 DealHitTarget（命中冷却仍适用），b8c..bf9 检查引用/有效性，失败进 StopMe，c72 为 base DoLink；#73223 支持 BB 命中间隔覆盖，m_maxHitTimes<0 则 fallback。#73230 普通尾段 0x18094fff9..5000d 只有 _splitDamage 且 m_maxHitTimes>0 才构造 ModifierSplitter 0x1809500c6，不能仅按序列化标志推为“8次均分”；尚未完全核实本敌运行时 hit count 及末段伤害倍率/触发资格。
  - #73194 尾段 0x18094f215..f231 一般 Entity 目标检查 raw28 OUT_OF_GROUND；另 0x18094f233..242 查询 RallyPoint.get_inDefaultMode，证明锁链不是只查空地层或可被选中。见[实际常量](../core-abnormal-audit-20261209/enums.json)。本表内三个生产模板都为 stmkgt 敌，未发现卫戍合法被术师选中的实际生产者；故仅列未闭合 #9 查询关联，不扩大本次 Core 判定。
- 其他直接证据：战车平行组物伤+0基础攻击的延迟污染弹及 Holder2866（有源非环境固定纯伤、按受者根格高度选值、禁 HIT 回技）；逐火三 PropLikeEnemy mode1、#1317/1321 原 MaxHP 保存→次数 HP→强制复生→还原原 MAX_HP，沿 [Case11](../../cases/11-damage-apply-and-hp-application.md) 已有本敌原生证据，出生过渡真实 flag3 BLOCK_FREE 属 [Case109](../../cases/109-stronghold-enemy-mechanism-contracts.md)/#9；护障两 FLY 经同源同 key 的 +30 RES 光环；远眺死亡条件及标准脆弱 alias；单核掠食者白板（额外击杀日志不算 DOT/复生）；元核孽生者受伤进入临战、神经 Aura、仅对真实赘生甲壳标记生效的处决；两侵蚀敌攻击附加损伤，掠海 Fly→Normal 的 Holder8103 ON_BUFF_DISABLE 切 mode1 及 .5s stun，非普通浮空，沿 [Case110](../../cases/110-bounty-boss-protection-phase-and-movement.md) 的 ChangeMotionMode BlackBoard override 证据建模。

## 复跑

从仓库根目录执行，当前系统已有 capstone 缓存（版本由 native JSON 标明）。不同版本先重做定位，不沿用旧 index/VA。

```sh
python docs/research/evidence/enemy-e3-c-20261211/extract.py --out /tmp/e3c-config-replay
export PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId"
export PYTHONDONTWRITEBYTECODE=1
python docs/research/evidence/enemy-e3-c-20261211/extract-native.py /tmp/e3c-native-replay
python .agents/skills/arkbattle-native-research/scripts/archive.py --batch docs/research/evidence/enemy-e3-c-20261211
```

尾段之所以另存，是 native.py PE .pdata 边界截断了决定结果的普通路径；只取实际条件分支，不追协程帧间竞态。若直接调用别名超过100项，只保留别名数量与规范化 JSON SHA256，指令及目标地址原样保留。读表/抽资源和原生代码都是静态核验。
