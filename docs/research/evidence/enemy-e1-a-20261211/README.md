# E1 A 敌人实际绑定与关卡配置（2026-12-11）

固定镜像 Kengxxiao/ArknightsGameData revision `9a71210244df6a1db918b9637a43418c4727a5fd`（data v080）；选择 act3autochess `V3_1_1`，排除 tr01–04，顶层 60 JSON（含 `level_autochess_enemy_data` lookup，**不将 lookup 未查到实际引用的 ID 视为出怪**）。场上题定 12 家族/13 ID（含胄 `_2`），关联刺胄之弹、妖怪、后兽排除条件以及子代。资料是安装客户端静态序列化绑定，而非实机结果。所有对象记录 bundle 指纹、SerializedFile、PathID、对象 Sha256 和已解码 fields；MonoScript 按精确 file + PathID 连接，不用名称猜脚本。

| 原件 | 范围 |
|---|---|
| [configuration.json](configuration.json) | Enemy handbook/DB 节点和实际 level 引用（等级、m_defined 覆写全部保留），V3_1_1 pool 记录、实际召唤用分支/预置与相关路线；子代 character/skill 原表。 |
| [prefabs.json](prefabs.json) | `enm_pfb_18.884ca5.ab`、`enm_pfb_28.9157ab.ab`、token 包、Skill/Projectile 包中选择的行为组件。共 413 行、解析失败 0、MonoScript 匹配 413/413。渲染专用组件未保存。 |
| [holder.json](holder.json) | `buff_template_holder.53b453.ab` 中按实际组件的 templateKey 及递归字符串引用选取，70 模板，缺失 0；原始 event 数字、节点字段保留。`empty` 是实际模板；`enemy_acstmk[low_hp]` 实际 eventToActions 为空，不能以名认定其额外召唤动作已执行。 |
| [extract.py](extract.py), [scan.py](scan.py), [holder.py](holder.py) | 解码、精确引用与递归选择；复用已归档的 Unity type-tree reader。 |

- 真实 `PropLikeEnemy` 根 `-4896621178531360393`：再生（9010）只在 mode1 的特殊生命；相应真实 RebornTalent 与 ManualTriggerRebornTalent、#4357 原 MAX_HP 保存/恢复程序直接记录。普通派生生命消耗证据见 [Case11 §4](../../cases/11-damage-apply-and-hp-application.md)，已有跨消费者 [Case71](../../cases/71-reaper-heartcandle.md)（生命偷取检查活跃次数生命态）。项目不据此扩大 Core classification，而可通过共享 Content Effect identity/query 与已有生命 Hook 实现。
- 真实 `UNMOVABLE_PRIVATE` raw flag22：淤困 Parasitic `-3326342619414889916`、胄 common `8917350904993237303`、剑锤 Default/Back_End passive；与普通 bind 的 raw flag13 区分，[Case19](../../cases/19-effect-selection-and-immunity.md) 已有值语义。对应旧 #9。9012 的 `acloon_enable` 同时是 raw flag15 ALLY_TARGET_FREE 的实际生产证据（当前 Core `allyUntargetable` 覆盖单纯禁选）；标志完整枚举见 [原生枚举](../b4-chain-medic-20261211/native.json)。
- 矩兽、骨刺、黑云等配置选择和各子状态均保留；检查无源/固定量/skip 伤害、共享 SP 及波次边界沿 [Case08](../../cases/08-action-eligibility-and-interruption.md)、[Case11](../../cases/11-damage-apply-and-hp-application.md)、[Case39](../../cases/39-death-attribution-and-attribute-ranges.md) 已核通用机制。不声明本批逐一复跑 native 实现。
- 有限未闭合：蚀裂黑板 projectile_life_time=8 与静态 projectile lifetime100、movement delay10 的实际覆盖消费需后续核；淤困 Blink 是否保留仍有效阻挡关系、其图鉴低仇恨/HP damage_scale 与实际节点差异；胄低血额外召唤的实际触发链；模式边缘时序。以上没有冒充新缺口的直接证据。原生查询只定位 BslimeTalent_1 的方法签名（没有独立 AssignData override），并未执行反编译；不足以闭合寿命覆盖，查询不作为有效证据归档。

## 复跑

从仓库根目录执行（脚本固定本机现有 game 安装路经及包名；如客户端版本更换先定位相同指纹，不套用旧 PathID）：

```sh
python docs/research/evidence/enemy-e1-a-20261211/extract.py --out /tmp/ark-enemy-e1-a-replay
for f in configuration.json prefabs.json holder.json; do
  cmp "/tmp/ark-enemy-e1-a-replay/$f" "docs/research/evidence/enemy-e1-a-20261211/$f"
done
python .agents/skills/arkbattle-native-research/scripts/archive.py --batch docs/research/evidence/enemy-e1-a-20261211
```

`scan.py` 默认扫描敌人 bundle；按 `--bundle`、重复 `--prefix` 可缩小范围。复跑使用只读 UnityFS / SerializedFile 输入；若宿主 Python 缓存无法满足 native.py 依赖，无须修改本地客户端或借用旧版反编译结论。未做实机或项目构建/测试。
