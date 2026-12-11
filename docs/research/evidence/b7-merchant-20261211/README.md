# 行商老鲤 · 费用、反制符和延迟爆炸

2026-12-11 · [Case104](../../cases/104-merchant-fees-and-lee-charms.md)。客户端与固定镜像独立登记；非实机或热更覆盖观测。

| 文件 | 选区 |
| --- | --- |
| [tables.json](tables.json) | char_322_lmlee 基础、精英、潜能、信赖、两天赋、三技能十档、MER-X/Y 三级、两个范围、原表 Buff 模板；固定镜像六输入指纹及 commit，merchant 五角色的特性和再部署对照，专属 token 引用为空及相关 key 无命中。 |
| [prefabs.json](prefabs.json) | charpack/skills/equips/projectiles 真实模式、技能根、Talent、Trait、模组部件、selector、弹体组件与 CircleCollider2D；记录 bundle、CAB、PathID、脚本指针和对象摘要。 |
| [holder.json](holder.json) | 模板 776–785（费用、异状态反制、S1/S2/S3）、7051（Y 叠攻）及实际依赖的 evade_magic、knockback[relative]、switch_mode_restart_fsm。 |
| [animations.json](animations.json) | 默认实际 charart 的两侧 mapper→组件→asset→skeleton，30Hz 帧值、事件及指纹；不能仅凭资源事件推导实际技能。 |
| [native.json](native.json) | 7 个定向实际方法和相邻分支，含 DLL/Metadata 指纹；费用门槛、反制精确入站 Buff、符纸爆炸倍率和活 Ability 发射、S3 首弹与后续空弹选择。 |
| [filter-type.json](filter-type.json) | FilterUtil/FilterType 的实际字段枚举，4=HATRED_DES、33=HATRED_DES_BLOCKED_FIRST。 |
| 社区 | [老鲤](https://prts.wiki/w/Lee)、[溅射半径一览](https://prts.wiki/w/溅射半径一览)。页面直开失败，使用 2026-12-11 搜索索引的技能、天赋、模组和退场说明辅助静态分析；未伪造固定修订号。 |

## 复查

按 tables.json 保存的六表路径重新筛选运营角色键、技能引用和原表模块候选。prefabs.json 中的来源资源及 CAB/PathID 以 assets.py 定向选择并解码，Holder 14个实际模板的原始对象指纹与模板序号可直接筛取。动画由实际链跟进，圆半径取 projectile_chr_lmlee_s2 的 CircleCollider2D。

Native: #102511，0x1811f6508/651a/655a 为额外费用普通余额比较，0x1811f6584/65a5/65da 为基本费用负下限比较；#100082 0x181156098/10e/122/12f 取新 MAIN_BUFF 的 raw mask 并 MarkFinish，区别纯 admission；#100370 0x18117a84e/8ff/90d/92e 从 count 得倍率再覆写 Ability；#101494 0x1811b8a7e–b20 取当前 Buff.ability 并 CreateProjectile，#99495 0x1810ff870/8c7 区分清洗键与来源；#93732 0x180f936da–e8 的首段门槛、#93746 0x180f937e8/938d7 spellCnt 与 projectileKey 区分空弹。复用 [Case A](../../cases/01-buff-installation-and-parent-scope.md)、[事件与公式](../../cases/38-damage-classification-and-permissions.md)、[开场时间](../../cases/07-action-timing-and-animation.md) 和 [施力](../../cases/15-locomotion-native-semantics.md) 的既证普通路径。只对会改变费用、消费、倍率和伤害数量的窄差异做静态方法核验。

~~~sh
skill=.agents/skills/arkbattle-native-research/scripts
batch=docs/research/evidence/b7-merchant-20261211
work=.cache/research-batches/b7-merchant-work
python -B "$skill/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/replay.py" "$batch" --game "$game" --out "$work/replay"
~~~

game 取本机备忘中的客户端根路径。最终复查 7 个原生方法、1个类型、6个 Bundle，0 不可用选择器。回放不恢复专用解码或实机行为。
