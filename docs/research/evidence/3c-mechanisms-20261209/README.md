# 3-C 机制补核（2026-12-09）

对应 Case 01、09、21、29、33、38 的增量证据，不替换既有通用机制证据。调查对象为极光、深巡、旅骨、风絮及传统隐匿敌人。游戏文件日期 2026-11-24（不是已核定的游戏版本号）；固定原表镜像修订 `9a71210244df6a1db918b9637a43418c4727a5fd`。原生证据为静态 IL2CPP fallback，未实机、未核实时 XLua。DLL 与 metadata 指纹分别为 `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`、`b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`。

## 文件与选择范围

- [prefabs.json](prefabs.json)：选定组件的 Bundle 路径、SHA256、SerializedFile/CAB、PathID、层级、MonoScript PPtr、解析后的实际脚本名（含命名空间、程序集）及实际字段（非整份 Prefab）。原始提取使用 [已有 type tree 解码器](../targeting-pipeline-20261109/content/extract_content.py)；缓存未单独记录 Bundle SHA256，本次整理在仍安装的同名 Bundle 上重取指纹并重新解析所选字段、核对一致。32 个不同的脚本 PPtr 均指向共享 CAB `CAB-658d74aab777086fc32b93f385be999a`，已在 `anon/76d3c22213155a6eeaed6d0e36b96036.bin` 中按 PathID 读取实际 MonoScript，指纹与 [arrival-fields](../arrival-fields-20261208/configuration.json) 同版记录一致；不保留未选脚本。
- [tables.json](tables.json)：固定原表文件哈希、AMMO 统计、相关等级字段（极光全等级 duration；其余等级只保留首档与 M3 的相关字段）、角色天赋／模块绑定及风絮的选定模板。无完整原表或普通数值矩阵。
- [native-selected.json](native-selected.json)：本版方法索引、全名、token、VA、选区和由原生读取器得到的指令字节及调用注释；不是完整方法体。若跳出初始物理体，按下述 logical body 或选区复核。Aurora/Underflow 的分段摘录与其各自完整 body 使用同一客户端，部分扩展缓存没有独立指纹，不补造。过滤枚举附记为元数据字段顺序证据，而非另行读取的枚举常量字节。
- [homebound-holder.json](homebound-holder.json)：旅骨六个实际选中的 Buff Holder 事件程序、对象与源指纹，排除其他 9,319 个模板和扫描命中。原辅助脚本固定写入 2026-11-14 日期，保留该历史字面值并注明本批 2026-12-09。
- [timing.json](timing.json)：极光 S2 与风絮两技能起降的四个 Spine TextAsset 选区，仅保留对象身份、指纹和 30FPS 解析数值；两方向核对一致，不留动画资源。
- [archive.json](archive.json)：归档工具生成的来源、产物哈希及原生选择器清单。

## 七项证据定位

| 项目 | 配置定位（PathID 或表键） | 原生决定性分支与边界 |
|---|---|---|
| AMMO 耗弹与结束 | 极光 Counter `-757161233930424615`、攻击 `-7925822880811618599`、技能 `-931179657348482155`；AMMO 统计、动作帧 | #64595 `0x180605f46` event4，先于输出 `0x1806060c0`；#97515 `0x181064373/3ce/3d3/3fc`、#97517 `0x181063957/989`，#64598 `0x180606fcc`、#97525 `0x18106479f`、#75087 `0x1809e137d`。D/N：普通释放先消费，末弹在动作结束或 detach ready 后检查结束，不是每次输出后结束；手动弃剩余由配置允许，未另存完整 RetriggerSkill。容量9不是表 duration。 |
| 反隐与阻挡破隐 | 深巡 SPT-X 三阶 Aura `7624259178162251861`、validator `2399322811108714581`（亦选一、二阶 Aura）；侦察兵 Aura `2294613297242418629`；弩手 checker `930114646708390013`、潜伏者 `1915533585889569724`、侦察兵自身 `980187815501475269` | #68043 `0x18074cb6c`、#68062 `0x180748ed9`–`0x180748f0f` 消费 INVISIBLE=9 免疫，后者也抑制 CAMOUFLAGE；#95712 `0x180fea887`、`0x180feabac`–`0x180feac2f`、#95938 `0x180ffc8e9`–`0x180ffc95f`、#95936 `0x180ffc2ad` 是具体开关与恢复时钟；#78691 为阻挡关系路径。D/N：反隐不删除原异常 Buff，阻挡破隐不等于登记免疫；同名 SPT-X 的普通 DEFAULT 组竞争与「至少一个有效免疫登记」是两个概念，不能按每个独立来源均生效推演。 |
| 深巡 S2 直接多目标 | 两模式 MeleeAttack `-4152125661971326230`、`7451759647143254762`，对应 Selector `3351625775315245802`、`-1124377920998319382`；显示 selector `3421733393349659907`；普通攻击 `-2377891838402667798`；区形 3-2 | D：实际攻击 selector 与展示范围不同；实际是 blocked-first 后方向距离补目标、定额3/4，非逻辑穿透弹。Selector 顺序解释复用 [targeting-pipeline](../targeting-pipeline-20261109/README.md)，非重新提取其整套原体。 |
| 来源命中率与取消 | 旅骨命中率天赋见下一项 | #93298 `0x180f6ea11/35`、`0x180f6eb83`、`0x180f6eba1`，#93299 清标志；#73383/#73385 `0x18096da99`/`0x18096d25f` 复制到 Projectile；#68245 `0x1807448cf` 后 BUFF/null/context/force 分支；#68246 `0x18073dccd`–`0x18073dd44`；#73032/#73033 `0x180953fdd`。N：共享 Ability/Projectile 上下文的攻击轮抽样、普通 HIT_FAILED=6 接收前取消；MISS=2 豁免不自动覆盖该原因。不保证特殊上下文来源继承、退场、EP 或独立周期伤害。 |
| 旅骨覆盖及重量动态 | talent marker `-7281276759169049430`；技能 HitEnemy/HitTile、炼金单元接触组件 `7815546319862250200`、`7471038838742550670`；Holder 6414/6415/6413/6411 与两技能基础 DOT | #66765 `0x1806caefd` → `0x1806caf1e` → `0x1806caf2c`，`0x1806cae6d/8f`；#66610 `0x1806c066e/678`；#99693 `0x181104f8e`。D/N/I：有效负比例按实际重量阈值及0.1s检查更新、绝对值优先级支持较大降幅胜出，与 [PRTS 旅骨](https://prts.wiki/w/旅骨) 所述优先较高最终倍率冲突。不是实机确认，未闭合被覆盖候补更新细节，也无其他异名减益共组证据。重型伤害为独立寿命子项，非单笔基础 DOT 改系数。 |
| 风絮 BlockMode 转换及光环 | T1 Aura `-3473435998802609988`、validator `-6749640743847331652`、起飞安装 `2318190540492437692`、S1/S2 mode、事件附件、`taraxa_t[aura]` 与 `taraxa_fly_mode` 等模板 | D（结合 [tippi-air-blocking](../tippi-air-blocking-20261029/README.md)）：初始 WALK/GROUND，转换 BlockMode=FLY 与物理 Layer 不同；起飞 CAST_START 安装、落地结束移除。天赋看接收者 FLY 模式且同名 DEFAULT 非独立来源；转换、离开接触与卸载清子项。不追实际同 Tick 次序。 |
| 风絮 S2 治疗链 | 主攻击 `5661162899858192572` / selector `5064085090217097404`；SecondSelector `-4999452296980924228` / `-8824842318984447812`；SplashSelector `-1320451188550403908` / `-8560662727063635780` / range `-3822270150983354180`；两弹逻辑与治疗附件；`taraxa_s2[second_heal]`、`taraxa_s2[splash]` | D/I：主治疗 postFilter75，额外目标由另一个 selector 选择；命中中心的 x-4 溅射另有 selector。额外主弹继承 splash、逐弹独立选择且可越出本体射程、不整轮去重／不递归为配置推断；未闭合 EmitProjectileUseAbilitySelector 继承方法体、来源退场后 alias 查找及同血比平手。不因主弹 _managedBySource=0 就声称退场后必能重选溅射。无本批风絮专用 native 方法体。 |

D=选定配置／固定原表；N=当前静态 fallback；I=已查配置/路径的推断。结论仅限所列条件，不扩展到同类效果的所有特殊入口。

## 复查命令

在仓库根运行，替换实际安装位置；以下 `--out` 均写入新复查目录，不改历史摘录。需要本机 liblz4，反编译另需 native/replay 脚本的锁定 capstone 依赖。

```sh
skill=.agents/skills/arkbattle-native-research
batch=docs/research/evidence/3c-mechanisms-20261209
game="$HOME/.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights"
out=.cache/replay-3c
export UV_CACHE_DIR="$PWD/.cache/uv"

# 复查选中 MonoBehaviour 的原始值和 PPtr、PPtr 指向的 MonoScript 类型、Holder 对象的六个事件程序
python -B "$batch/replay-prefabs.py" --game "$game" --out "$out/prefabs.json"
python -B "$batch/replay-holder.py" --game "$game" --out "$out/holder.json"
# 可单独对 Bundle/CAB/PathID 提取原始对象，例如极光 Counter
uv run "$skill/scripts/assets.py" "$game/Arknights_Data/StreamingAssets/AB/Windows/charpack/char_422_aurora.ba5e2a.ab" \
  --file CAB-e823e0670b65e98534ed3163b750596a --object -757161233930424615 --out "$out/aurora-counter"
# 动画数值：使用仓库 pinned AUE Spine reader，字节指纹与历史外部 reader 一致（见 timing.json）
python -B "$batch/replay-timing.py" --game "$game" \
  --spine-reader "packages/web/vendor/aue/packages/spine/src/skeleton.js"

# 原生先核客户端指纹，再复核方法身份；replay 也检查表内的 Bundle 指纹。
uv run --locked "$skill/scripts/native.py" --game "$game" --out "$out/probe.json" probe
uv run --locked "$skill/scripts/replay.py" "$batch" --game "$game" --out "$out/native"
# 物理函数体之外的分支，以同版 selector 复查 logical body；
# 使用既有历史脚本，原选区在 native-selected.json 的 selectedRanges。
set -- 64595 64598 75087 97515 97517 97525 68043 68062 78691 95712 95936 95937 95938 \
  66765 66610 99693 68245 68246 73032 73033 73383 73385 93298 93299
indices=()
for id in "$@"; do indices+=("--body-index" "$id"); done
uv run --with capstone==5.0.7 docs/research/evidence/facing-semantics-20261113/extract.py \
  --game "$game" --out "$out/logical-bodies.json" "${indices[@]}"
# 单独核具体分支可用 native.py disasm-at，取 selectedInstructions 中实际指令起始 VA。
uv run --locked "$skill/scripts/native.py" --game "$game" --out "$out/counter-branch.json" disasm-at 0x181064373
uv run --locked "$skill/scripts/native.py" --game "$game" --out "$out/filter-type.json" type Torappu.Battle.FilterUtil/FilterType
```

表查询采用固定 Git revision，不从当前网页推导旧版。原表为仓库子模块 `assets/arknights-game-data` 的 `zh_CN/gamedata`。以下例子定位原始节点，其他查询同 [tables.json](tables.json) 中的表名和键，等级投影保留列 `durationType / duration / rangeId / prefabId / blackboard` 的相关子集；角色取对应 key 的 `phases.attributesKeyFrames` 与 `talents[0].candidates`，模组取对应 key 的 `phases[].parts[]`（TALENT、resKey 非空）。

```sh
git -C assets/arknights-game-data rev-parse HEAD
table=assets/arknights-game-data/zh_CN/gamedata
uv run "$skill/scripts/config.py" "$table/excel/skill_table.json" --out "$out/ammo-levels.json" \
  select '/skchr_aurora_2/levels/*' --field /durationType --field /duration
uv run "$skill/scripts/config.py" "$table/excel/skill_table.json" --out "$out/ammo-counts.json" \
  stats '/*/levels/*' --where /durationType '"AMMO"' --by /duration
python - <<'PY'
import json
from collections import Counter
from pathlib import Path
d = json.loads(Path('assets/arknights-game-data/zh_CN/gamedata/excel/skill_table.json').read_text())
levels = [(key, lv) for key, skill in d.items() for lv in skill['levels']]
ammo = [(key, lv) for key, lv in levels if lv['durationType'] == 'AMMO']
print(len(levels), len(ammo), len({key for key, _ in ammo}), Counter(lv['duration'] for _, lv in ammo))
PY
uv run "$skill/scripts/config.py" "$table/battle/buff_template_data.json" --out "$out/taraxa-splash.json" \
  select '/taraxa_s2[splash]'
```

整理完成时已复验同版客户端的 24 个方法身份与 1,147 个指令字节区间、100 个配置组件的选定字段、PPtr 和 32 个不同的 MonoScript 类型、6 个 Holder 模板以及 4 个动画对象。原表 AMMO 查询同样复验 381 个等级样本。

历史通用语义继续由 Cases 与原对应批次支撑；此批不留完整 DLL、metadata、Holder/Prefab/动画 dump，也不将 PRTS 社区描述等同实机或新证实的静态分支。

## 风絮二次发射节点窄查（2026-12-09 补核）

[新增选段](taraxacum-emit-native.json)记录本版客户端 `EmitProjectileUseAbilitySelector.Execute`（#101523）及必要的创生／注册尾段。新增同一 S2 Attack 上的 `BuffDuringCastingFixed` 组件（PathID 8114612629470640316，second_heal），其原能力 RangedHeal 的 splash activeBuff 已在前批配置中。未保存完整方法或原生资源。

- Execute 的 _sourceType／_targetType 解析分别给出来源和查询中心；_startPointTarget 只改变发射挂点。当前 source 或 target 为 Unity-null 则失败；需要在 source 的已挂载 Ability 中找到别名（requireActive=false），失败直接返回。没有根据旧弹道缓存重建 selector 的回退。
- 当前别名选择器以 _targetType 对应对象位置搜索，逐次加／清排除；SplashSelector 实际 x-4，不重套主 Attack 范围，因而可越出本体治疗范围。两枚主弹分别查询、排除本次中心。
- _CreateProjectileInternal 的 FROM_BUFF 分支把原 Buff 的 ability（非用于选择的别名 Ability）传给 CreateProjectile。ActionController.Init 从原 ability 的 GetActiveBuffs 虚槽取初始附件列表；其后才 RegisterBuffs，空列表不覆盖，_overwriteBuffs=false 的非空列表也为 additive。第二主弹继承主 RangedHeal 的 splash。_dontAddBuffs=1 的子弹不递归仍依据既有实际配置。
- 不要求 alias 为 ACTIVE，S2 正常结束后的别名挂载状态未单独核实；来源普通离场后不新选溅射，已发主弹的独立结算不因此取消。结论限当前静态 fallback 与上述配置，未实机/XLua 验证。

同版本复查（在仓库根执行；game 与前述相同）：

```sh
skill=.agents/skills/arkbattle-native-research
out=.cache/taraxacum-emit-replay
mkdir -p "$out"
uv run --locked "$skill/scripts/native.py" --game "$game" --out "$out/emit.json" disasm 101523 101527 94902
for va in 0x1807420f5 0x18109d720 0x180a98529 0x1811b83e7 0x180962c60 0x18096223a 0x18096d8e6 0x18065863e 0x180658490; do
    uv run --locked "$skill/scripts/native.py" --game "$game" --out "$out/$va.json" disasm-at "$va"
done
python docs/research/evidence/3c-mechanisms-20261209/replay-prefabs.py --game "$game" --out "$out/prefabs.json"
```

其中 batch 为 `docs/research/evidence/3c-mechanisms-20261209`，所录每段字节/VA可与复查输出直接比较。决定性字段／方法身份：GetActionTarget #98446，TryFindFirstAttachedAbility #68127 (requireActive=false)，FindTargets_DISPOSE #77319，_CreateProjectileInternal #101527，ActionController.Init #73492，AbstractAnimatedAbility.GetActiveBuffs #94902。保留原表与既有组件批次不变。
