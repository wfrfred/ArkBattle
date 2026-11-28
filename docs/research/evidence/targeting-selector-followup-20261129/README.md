# 选择器与泥岩攻击绑定补核

2026-11-29。只核对具体 Selector 与能力的普通 native 路径，未运行游戏、未验证活跃 XLua。客户端指纹与 Case33 相同：DLL `cf7956bf88a61986859ef55c026d231713e2d12cf69ffd9a19779ab491cf76ff`，metadata `e58fb854ae519bc22f7d8bc7ac83502425a51b896a907a3374f5215202f9caa5`，Windows x64 metadata v29。原有材料不重写。

## 配置身份

- 克洛丝、玫兰莎、弩手：复用 [selected-prefabs](../targeting-pipeline-20261109/content/selected-prefabs.json) 的实际 Mode/能力/Selector 配置。
- 泥岩普攻：本批 `mudrock-character.json` 读取实际 `charpack/char_311_mudrok.ab`，根 Character 的 Default Mode `-2746105464653000528` 指向 MeleeAttack `-9001550473185898320` 与 SelectorTrigger `-8769528996521160528`，Trigger 同物体的 BlockedOrAdvancedSelector `8395120726274953392`，原始对象和外部 MonoScript PPtr、Bundle 指纹均保留。其目标限制开启，maxNum=1，postFilter=4，不按阻挡数限制，不执行最后嘲讽排序。攻击自身 selector=null，input target，启动时绑定，动画攻击事件前摇，alive 原目标补入，死亡不中断。S3 的 Mode 不作为普攻配置。
- 泥岩 S2：复用 [实际技能与 RollAttack 组件](../resource-mechanisms-20261114/damage/mudrock-s2-classification/content.json)。CastSkill `-8621369842960336780` 的 extraAbilities 引用 MeleeAttack `8290759946353997940`，触发器引用 `854831876055136372`。RollAttack 指向 AdvancedSelector `-3867783893802977164`，AutoLoadBoxRange 同物体；敌方/地面/普通 category，postFilter=0，限制关闭、maxNum 序列化为1，lateTaunt=0。RollAttack 从 owner 搜索，启动时取名单，不补入原目标，指定时间、前后摇0、无动画事件等待。根 AnimatedActionToOwnerAbility `3130726341302253684` 按顺序 TriggerAbility（SOURCE→SOURCE, RollAttack, castDirectly=false, useCastResult=false）→ HealViaMaxHpRatio（自身，忽略 HealFree）→ CreateEffect。

## 排序指令锚点

- [Case33 priority/native.json](../targeting-pipeline-20261109/priority/native.json)：SecondaryFilterAdvancedSelector.OnPostFilter #76207 先 Filter(...128)，max<=1 且不晚嘲讽时，若匹配二次条件的对象存在，倒着删掉不匹配者（0x180a3bb79–bbe7）；无匹配保留原名单。在多目标或启用晚嘲讽时，两游标扫描，遇匹配项直接交换 i,j（0x180a3bc62/77），推进 j，匹配项相对顺序保持，不匹配者不必保持相对顺序。例如 [G1,G2,F1,F2] → [F1,F2,G1,G2]；[G1,G2,G3,F1,F2] → [F1,F2,G3,G1,G2]。最后可选 StableBubbleSort 按当前 tauntLevel 降序，再 Shrink。实际克洛丝配置为 postFilter4、secondaryFilter0、max1、lateTaunt=false，故空中优先跨越基础仇恨比较；若不存在合格空中目标回退原仇恨排序。多目标和晚嘲讽行为是同类通用分支证据，不冒充克洛丝实际启用。
- `FilterUtil._CreateFilterFuncs` #75923（本批 native.json）在 0x180a22bb6 建第一个委托，0x180a22bc5 将 key=0 送入登记；本批 filter-binding.json 记录该委托构造前 0x180a22ba7 实际加载的 0x188c327b8 原始 encodedUsage=0x6002512d，MethodDef index=75926；`_Filter_All` #75926（本批 filter-all-and-coroutine.json）直接从虚槽57（0x180a23231）读取 createdTime，并返回true。槽57 的 `Entity.get_createdTime` #67387 见 [qualification-sources](../targeting-pipeline-20261109/qualification-sources.json)。FilterUtil.Filter #75920，0x180a214bc–c9 对 postFilter0 将数量参数替换为候选 Count，故字段 maxNum=1 不限制范围全量攻击。普通共享 Filter 经 weighted queue，不保证原范围枚举顺序。Queue.Add 的 0x1853ff544/54f 比较 new 与当前项，正数继续向后查找，因此按创建时间权重升序（比较仍受普通 FP 分桶／间距处理）；Entity.CompareTo #67718 直接将 UID 按 UInt32 CompareTo 比较，平局仍由 UID 升序决胜。该路径不使用仇恨／阻挡关系加前，也不能视为没有排序。
- 玫兰莎/泥岩普攻 BlockedOrAdvancedSelector #75741 按当前阻挡列表顺序验证并放入，未满才走范围补足；没有先对所有候选统一加权排序。弩手实际 Default combat 是独立 MeleeAttack，普通 Attack 则 RangedAttack＋AdvancedSelector(postFilter4/max1)。[上游](../targeting-pipeline-20261109/binding/upstream/bodies.json) 的 CombatWrapper.GetTarget #78191 关系取目标；不要求一般范围 Trigger 判定。玫兰莎、泥岩、弩手所选真实能力 selector=null、AT_BEGINING＋输入目标补入，攻击事件到达不重跑通用候选查询。

## 输出与根动作

[Case33 binding/native/bodies.json](../targeting-pipeline-20261109/binding/native/bodies.json)：DoCastOnTargets 从索引0递增读 castTargets，0x1805fc7b4 检查 ObjectPtr.ValidAndAlive，0x1805fc81f 调用该 Ability 的实际作用虚槽，每项处理后另检查是否中止循环。失效项跳过，不重跑 Selector／一般资格或按新仇恨补入。实际接收仍由 Damage/Buff 独立处理。

本批 native.json 的 AnimatedActionToOwnerAbility.OnSpellStart #92209 在 0x180f4023d 调 RunActions；[TriggerAbility.Execute](../operation-results-20261110/action/native-bodies.json) #102055 在 call 子 Ability 后由 useCastResult 控制结果，false 不要求子能力成功才继续。普通实际配置的动作顺序是先调用 RollAttack 再调用自身回复。StartBattleCoroutine #65718 的 deterministic 路径调用 CoroutineSimulator.StartCoroutine #65199，后者 0x18068bf8d 直接调用 RuntimeHandler.MoveNext；Unity 非 deterministic 路径另调 MonoBehaviour.StartCoroutine。进一步核实：**子能力先绑定名单、根先回复生命、子能力随后输出伤害**。AbilityStandard/<_DoCast>d__86.MoveNext 初始状态在 0x180611a3b 调 virtual slot80 OnWaitForPreDelay（对应签名见 Case33 binding/native/contracts.json）；实际 EasyToStartAbility/<OnWaitForPreDelay>d__16.MoveNext 非 event/noninterrupt 分支在 0x180f9e300 构造 FP WaitForFixedSeconds。即使 preDelay=0，实际 FP iterator #65146 （wait-fp.json）在 0x180690184/186 将 RoundToInt(time/deltaPlayTime) 下限夹为1，首次调用在 0x1806901e6 返回 true 并 yield。RuntimeHandler.MoveNext（coroutine-move-next.json）处理嵌套 IEnumerator，直到真实等待后返回；根动作继续执行 HealViaMaxHpRatio，之后子能力才恢复执行伤害。AT_BEGINING 的范围名单已经绑定，不在此等待结束时重搜；各对象仍做 alive/身份检查。根序列的调用先后不能直接解释成伤害结算先于回复。未实测实际同一逻辑帧内恢复次数，因此不将最少一次等待直接转写为项目某个固定 Tick。

## 复跑

```sh
batch=docs/research/evidence/targeting-selector-followup-20261129
game='/mnt/c/Program Files/Hypergryph Launcher/games/Arknights Game'
out=.cache/native-research/targeting-selector-followup-replay
export UV_CACHE_DIR="$PWD/.cache/uv"
python "$batch/extract_mudrock.py" --game "$game" --out "$out/mudrock-character.json"
python "$batch/filter-binding.py" --game "$game" --out "$out/filter-binding.json"
extract=docs/research/evidence/targeting-pipeline-20261109/extract_qualification.py
uv run --locked --offline "$extract" --game "$game" --out "$out/native.json" \
  --method Torappu.Battle.FilterUtil._CreateFilterFuncs \
  --method Torappu.Battle.BattleController.StartBattleCoroutine \
  --method Torappu.Battle.Abilities.AnimatedActionToOwnerAbility.OnSpellStart \
  --type Torappu.Battle.Abilities.AnimatedActionToOwnerAbility --type Torappu.Battle.FilterUtil
uv run --locked --offline "$extract" --game "$game" --out "$out/filter-all-and-coroutine.json" \
  --method Torappu.Battle.FilterUtil._Filter_All \
  --method Torappu.Battle.CoroutineSimulator.StartCoroutine \
  --method Torappu.Battle.FilterUtil._SecondFilterInExtraMode --type Torappu.Battle.CoroutineSimulator
uv run --locked --offline "$extract" --game "$game" --out "$out/coroutine-move-next.json" \
  --method 'Torappu.Battle.CoroutineSimulator/RuntimeHandler.MoveNext' \
  --method Torappu.Battle.AsyncUtil.WaitForFixedSeconds --type 'Torappu.Battle.CoroutineSimulator/RuntimeHandler'
uv run --locked --offline "$extract" --game "$game" --out "$out/wait-fp.json" \
  --method 'Torappu.Battle.AsyncUtil/<WaitForFixedSeconds>d__5.MoveNext'
```

本批使用旧提取器的静态版本指纹记录和结构；其内部 collectedOn 固定为原提取器日期，实际本批复提日期为本 README 所列。未穷尽特殊游戏模式（例如 extraMode 二次调整）和 XLua 覆写，不将普通路径推及所有派生行为。
