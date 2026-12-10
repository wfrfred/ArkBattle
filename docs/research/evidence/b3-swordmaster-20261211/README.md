# 剑豪 · 艾丽妮与锏

2026-12-11，国服 Windows 静态普通分支、实际资源与固定原表。涵盖两人全部六技能、双天赋、SWO-X/Y 及艾丽妮 ISW-α 的限定范围。结论、限定条件在 [Case 73](../../cases/73-sword-levitation-and-tremble.md)。社区说明见 [PRTS 艾丽妮](https://prts.wiki/w/审判官) 和 [PRTS 锏](https://prts.wiki/w/锏)。

| 文件 | 实际选择范围 |
|---|---|
| [tables.json](tables.json) | 表仓库修订、原文件 SHA-256、角色＋技能 ID、全十级、装备三级、技能／基本范围。原表给出 004 的 roguelike 门槛。 |
| [prefabs.json](prefabs.json) | 两个角色 charpack、全局 skills／equips／projectiles 选中根下的 163 个实装组件。包括策略、黑板前缀、角色模式、组、装备、弹道、范围、被动与主动 Buff。每对象保存包、CAB、PathID、MonoScript PPtr、原件 SHA 与字段。 |
| [holder.json](holder.json) | Holder 对象 PathID 6070581171229484677，相关 28 个模板保留表内索引、事件和完整节点。仅同名检索而没有本角色入口的锏 S2 盾不作技能结论。 |
| [irene-animation.json](irene-animation.json) · [blkkgt-animation.json](blkkgt-animation.json) | 两个默认外观的前后 mapper → skeleton 组件 → 数据资源 → TextAsset，30Hz 帧长、OnAttack 及来源包哈希；chararts 的多余动画事件不能覆盖时序由能力主动推进的选项。 |
| [splash.json](splash.json) | 艾丽妮 S3 实际命中弹体同一 GameObject 的 Transform 等比 1，CircleCollider2D 类58、圆心偏移 (0,0)、半径1.1；命中组件及其实际范围 PPtr 见 prefabs。 |
| [native.json](native.json) | DLL 814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81，metadata b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084。每个原生区间的 SHA 与选中指令。含 metadata 的 AnimatedActionToTargetAbility 父类，以及 Buff.OnStart／OnTick、轮级输出通知、指定卡牌部署程序。 |

**可区分的结果。** 锏 S2 选择动作直接继承 AbstractAnimatedAbility，与在 OnCastStart 产生来源命中值的 AbstractBasicAttack 为兄弟类。Buff.OnStart 发起安装事件；次数计时的 OnTick 在 0x1806c7774..77c2 检查计时、调用 OnTrigger，区别于安装即直接造成的同步伤害。AbilityStandard.ExecuteSpell 的 0x18060611c..12d 仅在 spellCnt=0 时派 slot101；另由 0x180606204 派 EachSpell。ISW-α 的 SpawnCharacterByUid #103624 在 0x18127d1ca 检查格，接着读 UID／方向取得 Deck，0x18127d336 调 SpawnCharacterOrToken，只在成功得到实体后于 0x18127d3ff AddBuffs。[多段普通路径与单轮命中](../../cases/38-damage-classification-and-permissions.md) · [攻击回复通知](../../cases/09-skill-mechanisms-and-requirements.md)

锏 S3 Pull 的黑板没有 p_atk_scale，基础倍率0经 MergeScale（0x180b7029d 乘算，0x180b702d2 下限0）仍为0。#93295 的 0x180f6e5e9..631 以有效伤害类型建节点，0x180f99e20 接 AbstractAnimatedAbility.NewDamageNode（普通缓存策略），0x180fc075c 构建 ApplyDamage。LinkProjectile #73219 默认到达即命中；0x18094f7ee 委托 Projectile.OnHitTarget 后才启动 DoLink 协程。#100264 于 0x18115472c..733 只拒绝小于0的倍率，0x181154854 调用 ApplyModifier。该绑定区别于完全没有 HP 请求的无伤位移弹。CheckAbnormalFlag #102487 → Attributes.GetAbnormalFlag 与 CheckMotionMode #103017 → changeableMotionMode 分开。

**复查。** 在仓库根目录，把 game 指向指纹相同的游戏目录。现有配置复核器逐对象比对包及对象 SHA、组件引用、字段与 Holder 索引。原表可按文件哈希和主键复取；CircleCollider2D 和动画使用 assets.py 对 CAB/PathID 取对象，动画再按记录的 SkeletonDataAsset 引用及解码器指纹读取。不包含游戏客户端或实时帧轨迹。

```sh
batch=docs/research/evidence/b3-swordmaster-20261211
work=/tmp/b3-sword-verify
mkdir -p "$work"
sed -e 's@^ROOT = .*@ROOT = Path.cwd()@' -e "s@^BATCH = .*@BATCH = ROOT / '$batch'@" -e 's/flametail-prefabs.json/prefabs.json/' -e 's/flametail-holder.json/holder.json/' docs/research/evidence/pioneer-context-20261211/replay-flametail-config.py > "$work/verify.py"
python -B "$work/verify.py" --game "$game" --out "$work/verified.json"
skill=.agents/skills/arkbattle-native-research/scripts
python -B "$skill/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/replay.py" "$batch" --game "$game" --out "$work/replay"
```
