# 卫戍 V3_1_1 敌人 E1-C 实际绑定与两项定向原生核对（2026-12-11）

选择范围：题定敌人 9029–9040（含三个 _2，12 家族／15 ID）；关联 9027/9028、1221（大君之赐）、10028–10030（三装备）另查、不重复计入。固定数据镜像 9a71210244df6a1db918b9637a43418c4727a5fd；60 个非教学根层 JSON（59 个关卡及共享描述文件）。各原文件字节 SHA-256、指针、匹配等级／覆写见 [tables.json](tables.json)。主题池中的 ID 不等同静态关卡出生；只从实际引用判定。活动 boss 血量/模式外层最终值不宣称等于数据库等级0面板。

[prefabs.json](prefabs.json)：当前 StreamingAssets 中实际敌人、关联弹道的序列化层级、CAB/PathID、MonoScript PPtr 及解析后的类名、完整选中节点字段、原对象 SHA-256、bundle 指纹；排除图形纯表现类、三个非本片普通比较根，不是全客户端配置转储。共 574 行，零解码错误和未解析的 MonoScript。[holder.json](holder.json)：实际所选 Prefab 所引用 templateKey 及可递归引用的 Holder 82 个模板（包括共同通用模板，均不把模板命中当实际挂载证明），记录 Holder 对象和指纹；另显式关联 disarmed_combat。 [tables.json](tables.json) 保存原表镜像的相应节点，运行时以实际 Holder 和 Prefab 为优先。

## 定向客户端核对

- **冲击之械**：配置实际选择 TakeDamageMoveBackEnemy（Prefab -5219868386621585772）及 SetTakeDamageMoveBackEnemyParam（Holder 4404）；调查判断受伤退行使用请求值、接收量还是实损，以及其位移是否失衡或独立位置移动。当前 DLL 814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81，metadata b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084。#79661 调用普通基类应用成功后才通过 threshold/step>0、Modifier.isDamage；0x180b2e3de 读取 Modifier& +0x48（现版本字段 unboxed realDelta=72，[modifier-type](modifier-type.json)）；Abs 后累计，0x180b2e43b FP 除 threshold，正值商于 0x180b2e48a 乘 moveStep 加 offsetRemain，0x180b2e4b5 累计对 threshold 取余，未见 floor/cast-int。避免把静态式改写成想当然的“每整500伤害才排队”；FP 实除原体另存。#79662 先普通 Tick，虚资格成立才 #79663；#79663 取当前面向 Opposite，min(余额,dt×maxOffsetPerSecond) 从余额扣减，跨格不可通则反射并投影到反向轴，最终 0x180b2ebcd 调 SetPosition。不是推力/重量/失衡表。静态原体不能证明运行时 XLua 未替换。见 [move-native](move-native.json)、[move-fragments](move-fragments.json)、[字段](move-type.json)、[FP](wave-and-fp-native.json)。
- **卫戍萨米**：实际 Madness 半血 Buff 的 Holder 8214 第2个节点 FinishCurrentWave 配置 finishAndSkip=false、其他跟踪选项 false；调查是否取消未出场敌人与是否解除最终等待。#103684 普通分支 0x181271983 调 #74179，后者 0x1809a4c42 从 +0xc0 清空 m_managedWaveEnemies，参数真才在 +0xc8 清 m_managedFinalEnemies。actual false 不调用 SkipCurrentWave，故是当时登记的 wave 等待释放，不跳未执行的出生或 final 等待。见 [wave-and-fp-native](wave-and-fp-native.json)、[wave-and-fp-fragments](wave-and-fp-fragments.json)、[字段](wave-type.json)。本片实际关卡单 wave、还有 66秒后的出生；不能从 ON_BUFF_START 名称误删这些计划。模式特化、XLua 未作运行验证。

## 复跑

从仓库根运行（历史选择器限定此指纹；若客户端变更先重定位）。复查 JSON/PPtr：
```sh
e=docs/research/evidence/enemy-e1-c-20261211
work=/tmp/ark-e1-c-replay
mkdir -p "$work"
python "$e/extract-prefabs.py" --out "$work/prefabs.json"
python "$e/extract-holder.py" --scan "$work" --out "$work/holder.json" --key disarmed_combat
python "$e/extract-tables.py" "$work/tables.json"
```
原生选择器：
```sh
# 当前本机 uv --offline 的 wheel 查询失败；使用本机已有 capstone==5.0.7 安装目录。
# 若常规依赖可用，直接 python/uv run 同样可复跑。
PYTHONPATH=/tmp/ark-capstone python "$e/extract-native.py" "$work"
python .agents/skills/arkbattle-native-research/scripts/archive.py --batch "$e"
```
未执行客户端、游戏运行时热更新或项目构建／测试；不伪造实机结论。数据中的历史枚举编码参考既有 Case15 已校验表。
