# E2-C 六类悬赏 BOSS · 实际配置与定向分支（2026-12-11）

范围：`enemy_2004_balloon`, `enemy_2005_axetro`, `enemy_2008_flking`, `enemy_2048_smgrd`, `enemy_2050_smsha`, `enemy_2052_smgia`（六题定 ID，六家族；无实际伴生额外敌）。固定镜像 revision `9a71210244df6a1db918b9637a43418c4727a5fd`。取实际 `act3autochess/V3_1_1` 活动 effect b_8/7/17/22/23/24；60个非教学顶层 level JSON（包含共享 lookup）全扫无题定引用，无关卡覆写。只取必要原表节点，非复制全源。

- [tables.json](tables.json)：handbook/DB 原节点、活动 effect 表、实际 ID 引用路径、60 源文件指纹和空命中、range x-4 及实际弱化/寒冷/晕眩/抵抗 DB 别名。
- [config.json](config.json)：当前热更 manifest `26-11-27-15-08-30-14016618` 与 base `26-11-22-02-54-32-24526330` 选中条目；敌包19/20来自 base，Holder `cb7c54`、Projectile `c4ef20`、GlobalBuff `685268` 取热更缓存。149个选中战术组件（含 fieldless Trigger、Collider、真实 MonoScript 与对象指纹），无解析失败或未解析脚本；17个 Holder 模板（按实际组件/DB key 的闭包）。保存字段时使用 byte-preserving reader 处理 common:928，避免把数值枚举2、3压成 bool。此为静态配置，未验证运行时 XLua。
- [native-types.json](native-types.json)、[native-methods.json](native-methods.json)、[native-tail.json](native-tail.json)：当前安装 DLL 814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81；metadata b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084，补核两项会改变战术模型的区别：
  - 喷气人实际 `enemy_balloon_s[fly]` #151 的 ChangeMotionMode 节点序列化 WALK 与 BlackBoard=1 并存；#103906 在 0x1812822e6..323 非 reset 普通分支取 _motionMode 默认并调用 BB 查询，再将结果输入虚调用（reset 分支 0x18128232c..356）；据 BB 配置及社区近地悬浮说明，空地目标身份与地面寻路分离。飞行/落地真实 BLOCK_FREE，飞行另 UNBALANCE_IMMUNE。并非 levitate。
  - 邪魔利刃 `rogue_3_blackfog[random_tile]` 真实 SharedRandomTileGlobalBuff 8488138097811062975，静态 s_targetTiles；#68999 0x1807949dc..a35 先查共享格集合，已有格不叠加，随后向共享／自身绑定集合登记；#69000 0x18079473d..7db 消费共享格与已有 Buff 资格执行成员更新；#69001 0x1807943f0..4449 普通 OnRemoved 有基类清理与共享集合相关操作，不证明最后源死亡是否自动触发 GlobalBuff 移除。与图鉴“持续生成”及社区逐格累积一致，不按移动光环删除旧格。
- 墓碑实际 Holder159 按伤害途径 RANGED 攻击倍率 .4、160/299 刷新全类型额度盾；图鉴全场削弱属于原地图。遗弃者 event21 ADDITION/MULTIPLIER 与离开攻击/接战状态4s的 checker 参数；雪祀 e2c 冷冻实际 DB alias、普通/馈赠两个 ChainedSelector 配置均无免费或回访；藤蔓 env flag 过滤真实 Holder8238 + weak 标准 DB 竞争组，首笔新安装 weak 按 [Case03 §3](../../cases/03-dispatch-and-nested-settlement.md) 的普通同容器派发候选缓存不参加本笔；未重新验证本敌实机、同组续挂的边界。图鉴文本不代替实际绑定。
- 社区对照：[喷气人](https://prts.wiki/w/喷气人)、[“遗弃者”](https://prts.wiki/w/“遗弃者”)、[“墓碑”](https://prts.wiki/w/“墓碑”)、[“邪魔的利刃”](https://prts.wiki/w/“邪魔的利刃”)、[陷落雪祀](https://prts.wiki/w/陷落雪祀)、[纠缠藤蔓](https://prts.wiki/w/纠缠藤蔓)。原始静态证据优先，不宣称实机、运行时 Lua、动画边缘竞态均已核实。

## 复跑

从仓库根执行，仅只读本机原表与当前 client：

```sh
python docs/research/evidence/enemy-e2-c-20261211/extract.py --out /tmp/e2c-config-replay
export PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId"
export PYTHONDONTWRITEBYTECODE=1
python docs/research/evidence/enemy-e2-c-20261211/extract-native.py /tmp/e2c-native-replay
python .agents/skills/arkbattle-native-research/scripts/archive.py --batch docs/research/evidence/enemy-e2-c-20261211
```

为避免重复保存万级泛型无关别名，native-methods 中大于100项的直接调用别名列表只保留数量与规范化 JSON Sha256；指令与目标地址原样保留，复跑脚本使用同样选择。原生复跑使用本机现有 capstone 5.0.7 缓存。不同版本先重做方法定位、核指纹，不复用当前方法号/VA。配置与定向 native 的复跑输出均逐文件 cmp 一致。完整复查依赖复跑脚本及归档中的 reader；没有运行项目构建、测试和游戏。
