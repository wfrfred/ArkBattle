# 关卡与召唤物怎样隐藏已有卡牌

2026-12-13。国服镜像 `9a71210244df6a1db918b9637a43418c4727a5fd`、Windows x64 普通静态分支。 [原表指针、Prefab、枚举、字面量和原生选段](external.json) 使用本批客户端指纹。D 为配置，N 为原生分支，I 为组合推断。未观测运行时远端开关、XLua 或同帧竞态。

**N　公共入口。** `Deck.HideCard` #67287 在 0x18070bfd1 检查完整 `isHidden`，已经隐藏且 force=false 会直接返回 false。其余分支调用 `Card.SetHidden(true, hideKey)`。#67286 激活已有隐藏卡调用 `SetHidden(false, hideKey)`，再检查整体可见性决定列表通知。force 仅控制前一个入口的写入门槛。键的实际合并还取决于 #67357 的远端配置。两入口都无需删卡或改库存。

## 《授法》奎隆

- **D**　`ro4_b_7` 的关卡波次和分支均引用 `enemy_2089_skzjkl`。实际 Prefab 的 `Modes/M2/Body/Talents/M2ReviveEnd/KillAll` 第四项为 `skzjkl_m2_t[withdraw_and_hide]`。奎隆与托生莲座都有 `CommonAbilities/PassengerStorage`。装载模板按 UNIQUE_ID 记乘客，莲座抵达出口时经选择器请求同步该黑板。转阶段模板先用 `SelectCharacter` 给命中者加瞬时处决，再对自身执行 #104079。处决和隐藏是两步。[既有莲座配置与身份检查](../card-timer-pause-20261123/README.md) · [PRTS 奎隆](https://prts.wiki/w/奎隆，摩诃萨埵权化)
- **N**　#104079 查找能力和黑板，缺失则不进入遍历。第一遍跳过 TOKEN、TRAP。本例 UNIQUE_ID=1，以卡数据 `uniqueId`（+0x6c）的十进制字符串查键。黑板含键时跳过，否则在 0x181287ea2 对该现有卡调用 `HideCard(card, "deck_default_hidden", false)`，继而记录角色 `id`（+0x10），不检查 HideCard 返回值。第二遍只看 TOKEN、TRAP，非空 `tokenOrHostKey`（+0x98）匹配记录的角色 ID 才在 0x181287fea 请求同样的隐藏。无关联的支援道具不会仅凭类别被隐藏。
- **I**　可由转阶段事件与当时的乘客名单产生一次写入。未运送且原本未部署、仍有库存的可见干员卡，是无需依赖处决回收时点的明确样本。若当时已因状态或其他键隐藏，这条路径可能没有补写。方法不删除卡，也不安装持续重判。该关原表没有 SHOW_ALL_HIDDEN_CARDS，ACTIVATE_PREDEFINED 的键均为装置。未发现本节点自动撤销，未证明整局绝无其他解除。已运送者在此处仅跳过写入，装载锁与 CD 的解除需另看对应程序。
- **D/I**　常规模式无固定队伍，关卡预置干员卡为空，先锋券可招 TIER_6，凛御银灰符合职业及星级。由此支持运送选卡干员后重新部署、同局存在未运送隐藏干员卡的场景。是否选中某卡还要看具体技能条件。未实测招募、关卡通关或每个选择器，也不外推到同名敌人的其他版本。

## 机械师 S3 与夜莺

- **D/N**　[机械师实际模板](../b3-sentry-protector-20261211/holder.json) 的 `mcnist_s_3_projectile` 在有效召唤物分支分别安装停表 CardBuff 和强制隐藏。#99940 取目标所属 Deck，以非零 `tokenOrHostUid` 查已有卡，缺卡则失败。隐藏用 `deck_default_hidden`、force=true，允许在旧单位尚在场时写入。弹道命中格时先请求显示并结束停表，失败清理及 ON_BUFF_FINISH 也有显示请求。显示只转 #67286，配置中的 force 在该分支没有传入。再次可见仍受卡状态、宿主等影响。可按冲锋事件配对管理，单看停表、场上是否有单位或技能总时长都不足以还原写入窗口。[冲锋及原卡生成](../../cases/74-sentry-shield-facing-and-rush.md)
- **D/N**　[夜莺](../../cases/86-nightingale-arts-barrier-and-cage.md) #67618／67619 改宿主在场位，#67598 以基础状态隐藏或宿主缺席决定状态隐藏。该分支可直接派生，未写入外部键。已部署幻影、未用余量和原卡均可保留。两名干员都可与选卡干员组队，但这两例隐藏的是召唤物卡，不能据此断言只收干员的技能会选中它。

## 另两条来源

- **D/N**　《止变》波次刷出妄躯，预置宿傲卡。实际 `enemy_2127_dysuih/Talents/BornSummon` 绑定 `enemy_dysuih_replace_card`，先取宿傲余量，再隐藏、请求获得宿怒。#100586 取黑板 char_id 或配置卡键，委托 #100590 按本例的 inHand 和键相等收集，在 0x1811783c5 直接 `SetHidden(true, "deck_default_hidden")`。该模板无对应解除。宿傲初始份数为 0，不能据预置断定届时必命中。
- **D/N，限模板**　`sandbox_v3_evacuate` 在定位事件先写 char_id，以 `sandbox_v3_evaluate`（原拼写）和 force=true 隐藏，再请求撤退等。#99937 按 ID 找已有 Card 并调用 #67287。未追实际关卡和解除，不能据此断言它与其他键一定叠加。

## 复核

从仓库根目录设置 game 为安装根、batch 为本批目录。调用 `native.py disasm 67286 67287 99940 104079 99937 100586 100590`，#100586 的后续分段另在 0x18117825c、0x18117827b 及后续 .pdata 边界用 disasm-at 展开。以下复查连续字节指纹、全部选段、原表与 Prefab 对象。枚举取 metadata 表 7/8 的压缩有符号默认值。字面量取 RIP 槽，使用类型 5、索引 `(encoded & 0x1fffffff) >> 1`，再读表 0/1。0x18117834b 的委托使用类型 3，解出方法索引 100590。

```sh
scripts=.agents/skills/arkbattle-native-research/scripts
PYTHONPATH="$scripts:${PYTHONPATH:-}" python3 -B - "$game" "$batch/external.json" <<'PY'
import hashlib, json, sys
from pathlib import Path
from native import PE
from unity_assets import bundle, serialized
game = Path(sys.argv[1])
doc = json.loads(Path(sys.argv[2]).read_bytes())
pe = PE(game / 'GameAssembly.dll')
sha = lambda b: hashlib.sha256(b).hexdigest()
for row in doc['result']:
    start, end = (int(row[k], 0) for k in ('address', 'end'))
    assert sha(pe.read(start, end - start)) == row['bytesSha256']
    for text in row['instructions']:
        va, code, *_ = text.split()
        assert pe.read(int(va, 0), len(code)//2).hex() == code
for row in doc['tables']:
    raw = Path(row['source']['path']).read_bytes()
    assert sha(raw) == row['source']['sha256']
    root = json.loads(raw)
    for path, expected in row['pointers'].items():
        x = root
        for key in path[1:].split('/'):
            x = x[int(key)] if isinstance(x, list) else x[key]
        assert x == expected
for row in doc['prefabs']:
    path = game / 'Arknights_Data/StreamingAssets/AB/Windows/battle' / Path(row['bundle']['path']).name
    assert sha(path.read_bytes()) == row['bundle']['sha256']
    data = dict(bundle(path)[0])[row['file']]
    objects = {str(o['id']): o for o in serialized(data)['objects']}
    for item in row['components']:
        o = objects[item['pathID']]
        assert sha(data[o['start']:o['start']+o['size']]) == item['sha256']
PY
```

Prefab 使用 [TypeTree 解码器](../targeting-pipeline-20261109/content/extract_content.py) 的 `decode(raw, helper.trees(data)[0][obj["typeid"]])`，按组件 `common:374` 到 GameObject，逐级读取首组件 Transform 的 `m_Father` 和 GameObject 的 `common:427`。记录的 ancestry 自子至父。
