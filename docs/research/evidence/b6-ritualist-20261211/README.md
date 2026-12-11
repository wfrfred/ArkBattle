# 巫役酒神 · 神经输出、诱导与静态牢笼

2026-12-11，对应 [Case 101](../../cases/101-ritualist-neural-pulse-and-cage.md)。固定国服镜像与本机 Windows x64 资源各自记录来源及指纹，不将当前静态绑定说成实机结果。

| 文件 | 选区 |
| --- | --- |
| [tables.json](tables.json) | char_1042_phatm2、两枚 Token、全部实际技能十档、原表双天赋及潜能，RIT-X 三阶，四攻击范围及分支描述；输入五表指纹、镜像提交。 |
| [prefabs.json](prefabs.json) | 实际 charpack、skills、equips、projectiles、btl_pfb_tokens 包的组件、对象层级与 CAB/PathID，MonoScript、黑板、序列化节点。包括主三模式、技能根、S2 诱导弹与两个 token 的真实 class。 |
| [holder.json](holder.json) | 实际模板键、索引、event 与节点；T1/T2、S1 神经倍率、S2 两步输出/缓存/诱导、S3 爆发生成/刷新与寿命，模组 elite/boss EP 增幅。 |
| [animations.json](animations.json) | 实际本体及诱导装置骨架及映射、动作长度/事件在30Hz下的帧样本；与不同模式实际是否等待动画事件的组件配对。 |
| [native.json](native.json) | 当前 DLL 与 v29 metadata 指纹、PropLikeStaticBlockToken 及其 HitRangeProvider 定向普通静态分支，ApplyFixedElementDamage.Execute 的参数控制和计算跳转。 |
| 社区 | [酒神](https://prts.wiki/w/Tragodia)、[本能的召唤](https://prts.wiki/w/本能的召唤)、[迷狂牢笼](https://prts.wiki/w/迷狂牢笼)、[诱发移动](https://prts.wiki/w/诱发移动)，网页正文无法直接打开，搜索索引 2026-12-11 摘要用于交叉说明；未伪造固定修订号。 |

## 复查

原表按 char_1042_phatm2、skills[].overrideTokenKey 查询实际子物及技能十档、charEquip、battle_equip.phases；按 rangeId 与黑板值取范围。prefabs.json 中的来源资源及 PathID 可由 assets.py 定向提取复核；Holder 从实际对象按模板索引及事件检查。主角攻击时序由 animations.json 的骨架映射链与实际组件一同确定。

定向客户端选择器：#79547、79550、79551、79553、79554、79566、79567（牢笼当前容量、HP 限制、刷新、空名单、阻挡资格、特殊命中范围），#100501（EP 跳公式）、#99274（主人属性赋值）、#100315（固定值 HP 计算分支）、#66685/66939/68231（event84 真实前置路径）、#64595（成功释放事件）、#64667（释放协程）、#64594（OnSpellStart 接纳入口）。另引用 [Case 22 旧版牢笼偏移](../../cases/22-block-positioning-and-interruption.md#nd迷狂牢笼的目标站位2026-11-22) 与 [Case 25 元素公式](../../cases/25-elemental-burst-recovery-timing.md)。当前 #79551 回满HP及逐项加入占量、后置锁定的分支可按 0x180b2ab54、0x180b2ad33、0x180b2ad67 核验；#100501 的 0x18116c6cf–d3 为参数分支，0x18116c6f3 仅在启用计算时进入。回放验证不恢复专用配置解码、没有运行时行为观测。

~~~sh
skill=.agents/skills/arkbattle-native-research/scripts
batch=docs/research/evidence/b6-ritualist-20261211
work=.cache/research-batches/b6-ritualist-work
python -B "$skill/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/replay.py" "$batch" --game "$game" --out "$work/replay"
~~~

game 取本机安装备忘记录。原生补充仅为明确材料尚未区分的公式路径与牢笼重捕获、伤判；普通动作、元素与异常沿已有案例核对。

最终复查：16 个原生方法、7 个 Bundle、0 个不可用选择器；新增三文档的相对链接目标均存在。未运行构建、测试或检查，未修改实现。
