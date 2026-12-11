# 卫戍 E1 切片 B 原生配置取证

2026-12-11。题定 13 家族（15 ID，9016 至 9028）。直接摘录固定镜像、当前 manifest 所选的本机 Bundle，并对会改变战术结论的状态分支补核当前 native；未运行游戏、未验证运行时 XLua。项目接口与候选缺口详见 E1 调查稿，不在本证据批次照抄业务结论。

- 原表 revision 9a71210244df6a1db918b9637a43418c4727a5fd；[tables.json](tables.json) 保存 15 个敌人表/图鉴完整选中行、64 个 act3autochess 关卡中 47 个含本切片 DBRef 的源指纹及直接选中动作/路线摘录。匹配到的 level=0；没有把名称或未 defined 属性当覆写。V3_1_1 中未命中题定 key 的直接标识值；关卡文件索引仍覆盖相关关底、随从与盟约生成路线。
- [config.json](config.json) 记录 hot manifest 26-11-27-15-08-30-14016618 的实际资源名；28、29、36 三包来自基础安装，Holder 与 projectile 来自同名热更新缓存。解码 14 个实际敌人根（9017_2 明确复用 9017 Prefab），12 个实际绑定弹道根，MonoScript 按外部 SerializedFile 与 PathID 解析（anon/76d3c22213155a6eeaed6d0e36b96036.bin）；选中组件无解码失败和未解析脚本。保留 pathId、对象哈希、层级、激活值与完整选中字段。Holder 的 91 模板为实际出现的直接键、递归引用及本家族前缀筛选的并集；后者不能单独作为实际安装证据。Holder 对象 CAB-7983df61b3ae63c96fb4e076fc3d80af / 6070581171229484677。检查具体配置如下。
  - 刺胄之弹：controller -2849729946761651752，check_block 6902620838181312984；Holder 4435 enemy_acstmr[check] event2/10/41；projectile_enemy_acstmr 绑定 SummonEnemyBehaviour -5313530528126996287。原有 [skipped-reception](../skipped-reception-20261127/README.md) 证据结论与当前节点一致。
  - 铳：同 Prefab Skills/1/2/3 及 Talents/1/2/4，但实际 DB 只在 _2 配置技能 2/3；射弹 projectile_enemy_achunt_ray 的 LaserHitBehaviour -7628473845808099539；其 _laserWidth=.5。三个簧由 h08_02(_s) 地图明确出生；退场/追逐/盾的绑定在对应 prefab CommonAbilities、Talents/1。
  - 管、弦与余音：acduml_t_1 4497、acdumm_t_1 4493；召唤子模板沿 summon_enemy Branch；余音 PropLikeEnemy 8005990904743166768 _acceptSpecificDamageType=false、_onlyAffectSpecificModeIndex=false，acdums_t_1 4502 与 acdums_t_3 4501 分别是受击转换/反击，和 HP 提交者不同。
  - 盟约召唤三型：实际 controller side=0、specificBlockMask=2；9024 的 FrozenBreak -2268781580722157126 绑定 index4383 event14 先 CheckAbnormalFlag(FROZEN) 后 AtkScaleUp 与 FinishAllBuffsWithCertainAbnormalFlag；9025/9026 实际共享 aclt[bleeding] 4372。
  - 机械：9027 的 TakeDamageMoveBackEnemy -5219868386621585772、acfnca[init] 4404 设置黑板参数 threshold=500、step=.05、maxOffset=.5；projectile_enemy_acfnca LaserHitBehaviour -1925861649566532333 宽2.9。9028 首次输出加倍与成功攻击清除为不同模板，4373、4374。伴生父路径参考 [spatial-content](../spatial-content-20261122/README.md) 和当前配置索引，不用旧热更新对象替代本批。

[table-event-names.json](table-event-names.json) 另保存同固定镜像 buff_template_data 的对应模板键与事件名，用于 event21 等数值含义交叉核对；不把镜像当作当前热更执行证据。复取时选 config.json/holder/templates 各 key 后读取 buff_template_data.json 的同名 eventToActions 键。

## 补核原生边界

本机 DLL 814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81；metadata b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084；以下均限该 fallback。

- 9027 曾在 Case37 的旧资源范围无实际实例，现在明确有选中控制器。 [moveback-type.json](e1b-moveback-type.json) 字段、[modifier-type.json](e1b-modifier-type.json) unboxed realDelta=0x48。DoApplyModifier(Modifier&,force) #79661 首先调用 Entity.DoApplyModifier，返回 false 不累计（[apply-tail](e1b-moveback-apply-tail.json) 0x180b2e2e3..304）；threshold/step>0 且 HP isDamage 后读取 abs(realDelta)，累加、以 FP 除 threshold 比零，正则加 quotient*step 到 offsetRemain 后取 modulus（[fragments](e1b-moveback-fragments.json) 0x180b2e3ca..4ba）。未见显式取整或上限10层；不把 PRTS 的层数推测视为已证。OnTick #79662 在 Enemy.OnTick 后调用逆向移动，_MoveByInverseDirection #79663 先判方向合法，取与 direction 相反方向，按 min(offsetRemain, deltaTime × maxOffsetPerSecond) 每 Tick 消耗；遇跨不可通行格先反射并沿原方向投影，最终调用 VisualObject.SetPosition（0x180b2e9a7..ea0d、0x180b2eadb..ebcd）。不是普通击退力、也不触发失衡。配置/原生足以确定是实际 HP delta 驱动的局部位置变化；量化误差/XLua 与 PRTS 的存疑描述不补造。
- 9020 actrpc_t_1 的 BlockDamage._filterDamageType=false 虽有 PHYSICAL_AND_MAGICAL mask 字段，PRTS 写物法；[native-extra.json](e1b-native-extra.json) 当前 BlockDamage.Execute 0x18116dcf7..dd69 先拒 cancelled/non-HP-damage；0x18116dd2c 检查布尔开关，false 跳过类型 mask。其当前 fallback 为所有 HP damage 类型可抵，不限物法（不含普通 EP 损伤或跳过接收事件的流失）。9018 法术容量盾确为 true/MAGICAL，不能泛化无类型限制。此分歧仍保留热更/实机边界。
- AssignModifierValueIntoBlackboard 当前 Execute 0x1810e5d63..5dcc 仅按可选 cancelled 检查，取 Modifier.get_value，无类型过滤，也不读 realDelta；9018 event7、9019/9020 event10 均设置 true，因此分别采成功 Applied 或未取消 Receiving 的值，而非实扣 HP。节点级证据未重新证明所有 Modifier 应用入口的派发范围。

## 复跑

在仓库根运行（配置脚本复用既有 type tree helper，只读；输出可置于 /tmp）：

    python docs/research/evidence/enemy-e1-b-20261211/extract.py --out /tmp/e1-b-replay
    skill=.agents/skills/arkbattle-native-research
    game='/home/wfrfred/.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights'
    # offline uv 当前缓存未命中 wheel manifest，实际用已有缓存解包的 capstone 5.0.7
    export PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId"
    export PYTHONDONTWRITEBYTECODE=1
    python "$skill/scripts/native.py" --game "$game" --out /tmp/e1b-type.json type Torappu.Battle.TakeDamageMoveBackEnemy
    python "$skill/scripts/native.py" --game "$game" --out /tmp/e1b-body.json disasm 79660 79661 79662 79663
    python "$skill/scripts/native.py" --game "$game" --out /tmp/e1b-modifier.json type Torappu.Battle.Modifier
    # 逐块复查额外 pdata 边界，起点见 e1b-moveback-{apply-tail,motion-tail,fragments}.json、e1b-native-extra.json
    python "$skill/scripts/native.py" --game "$game" --out /tmp/e1b-fragment.json disasm-at 0x180b2e313
    python "$skill/scripts/native.py" --game "$game" --out /tmp/e1b-node.json disasm-at 0x18116dced
    python "$skill/scripts/archive.py" --batch docs/research/evidence/enemy-e1-b-20261211

社区对照：[刺胄之弹](https://prts.wiki/w/刺胄之弹)、[铳](https://prts.wiki/w/假想敌：铳)、[碎铳之簧](https://prts.wiki/w/“碎铳之簧”)、[管](https://prts.wiki/w/假想敌：管)、[弦](https://prts.wiki/w/假想敌：弦)、[余音](https://prts.wiki/w/“余音”)、[不眠雪山](https://prts.wiki/w/“不眠雪山”)、[一个小节](https://prts.wiki/w/“一个小节”)、[一个乐部](https://prts.wiki/w/“一个乐部”)、[冲击之械](https://prts.wiki/w/冲击之械)、[量变之械](https://prts.wiki/w/量变之械)。只作独立佐证，数值冲突优先注明同版直接证据和未知边界。
