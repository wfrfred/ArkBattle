# 普通 AuraAbility 的接触边界补核（2026-12-08）

本次仍为同一客户端的静态普通分支，DLL／metadata 指纹见 [config.json](config.json)。与 [造型仪](../roberta/README.md) 的原件相同；不复制已有接触安装、退出、卸载的摘录。不宣称已验证运行时 XLua 或 Unity 碰撞器更新帧序。

## 当前内容的实际绑定

[config.json](config.json) 选取下列 Aura 的序列化组件与实际引用的 TargetValidator（MonoScript 均解析为 **AuraAbility**，非 AuraAbilityRealCheck）。所有实例设置 `selfOption=0`、离开或卸载时移除、不是每目标仅一次施加、`ignoreOwnerFakeDeath=false`。普通接触附加的 Buff 均为 `lifeTimeType=2`，并非按范围轮询的周期重新安装。

| 绑定 | Aura PathID | side / motion / category | 额外 validator | 受方 Buff |
| --- | --- | --- | --- | --- |
| 泥岩 S3 闭锁 | -5653823425127780868 | ENEMY / ALL / DEFAULT | 无 | `mudrok_s_3[slow]`；独立 Character 来源组 |
| 伏击客 X（伊桑） | 6379002364362395928 | ENEMY / GROUND / DEFAULT | 无 | `ethan_e_trait[slowdown]` |
| 夏栎 Default / S1 / S2 | 6925130462380730979 / 5336823441623919203 / -9041218161622603165 | ALLY / ALL / DEFAULT | 无 HP 谓词 | `quercus_t`（Default）／`quercu_t`（S1/S2），模板 `damage_resistance_GE[aura]`，周期 0.1 秒 |
| 哈洛德天赋 | -2736041084818351890 | ALLY / ALL / DEFAULT | 无 | `harold_t_1` |
| 瑰盐 T1 / S2 | 5055836479690324602 / 3942711374297053818 | ALLY / ALL / DEFAULT | 职业掩码 639 | `rosesa_t_1` / `rosesa_s_2[ally]`，均 disableOverride |

这里的“无”指不启用职业、异常、UnitType、额外目的等特化筛选，不表示忽略普通资格。所有 Validator 都启用 advancedOptions，`ignoreTargetFree`、`ignoreAllyTargetFree`、`ignoreHealFree`、`ignoreMotionMode` 均为 false，但 `purposeMask=0`，不是 HEAL 目的。夏栎受方控制器据 HP 变化改变派生庇护，不据 HP 阈值结束空间接触。

基于[案例 01 §8–9](../../../cases/01-buff-installation-and-parent-scope.md#8-2026-11-10-补核属性-descriptor合并与覆盖组)，上述 `overrideType=0` 的默认组仍按受方最终键选胜：泥岩为 `mudrok_s_3[slow]^cardUid`；伊桑、夏栎、哈洛德的键为各自 buffKey（伊桑同名副本均为同一基础键，不随卡牌变；本次未核对其他伏击客的实际键，不能由伊桑单一样本推导其他来源的叠加）；瑰盐两个 Buff 无组。组、受方实例、接触三者身份不同。

## 原生决定分支（同版本索引、VA）

| 原生方法 | 可重查的地址范围／结果 |
| --- | --- |
| AuraAbility.get_eeHandler #95010 | `0x180fc6b6b–0x180fc6c3c`，普通 handler 的周期参数 10，构建 TargetEnterExitHandler。既有 #95065 的 PeriodicTicker.Tick/Next 后只遍历 m_invalidTarget；#95066 只有入场失败才登记该集合。 |
| AuraAbilityRealCheck.get_eeHandler #95081；TargetEnterExitRealCheckHandler._UpdateCheckTarget #95093 | `0x180fc3cc3–0x180fc3d8b` 为另一 handler 的构建；`0x180fcd2a1–0x180fcd3d7` 对 m_enterTargets 与 m_effectTargets 的差异分别调用入场或退出。不能把此特化的周期资格撤销套在普通 Aura 上。 |
| AuraAbility.DoAttach #95029 | `0x180fc43c6–0x180fc4409`，SetData 的 ignore-side 参数为 true，GetLayerMask 后缓存 m_layerMask；阵营的初始预筛由物理碰撞层实现。 |
| TargetValidator.GetLayerMask #77919；TargetOptions.GetLayerMask #77297；BattleUtil.GetLayerMask #80550 | `0x180adc71c–0x180adc727` → `0x180a97870–0x180a97875` → `0x180b6f7b9–0x180b6f824`。读取 TargetOptions 非装箱偏移 0x54（装箱 0x64）的 m_targetSideMask，生成 ALLY_MASK、ENEMY_MASK、NEUTRAL_MASK，不是 motionMask。 |
| AuraAbility.OnTriggerEnter2D #95040；OnTriggerExit2D #95041 | `0x180fc5709–0x180fc571d`、`0x180fc5795–0x180fc57a8`；退出 `0x180fc5a49–0x180fc5a5d`、`0x180fc5ad5–0x180fc5ae8`。均检查当前碰撞层是否匹配缓存 mask，同一 Entity.mapLayer 后才投递进入或退出事件。 |
| AuraAbility.VerifyTarget #95039；TargetValidator.Validate #77918 | `0x180fc60d8–0x180fc6123` 调实际 Validator；`0x180adc8d6–0x180adc902` 根据 ignoreSide 选择 TargetOptions 的有／无 side 复验分支。普通目标资格主体仍是 motion/category/advanced。 |
| TargetOptions._VerifyAdvanced #77304 | `0x180a97fd9–0x180a982bf` 的分支按来源 side 查询异阵营 TargetFree/MotionTargetFree、同阵营 AllyTargetFree、可选异常／HEAL purpose、职业等；未调用独立迷彩检查。Case 33 的迷彩是 TargetSelector 额外分支，不能机械移植到这个 TargetValidator。 |
| Entity.set_changeableMotionMode #67908；Entity.OnMotionModeChanged #68241 | `0x18074cce2–0x18074cd1b` 更新 motion 并虚调用；普通 Entity 回调 `0x18073cc6a–0x18073cc88` 通知 BuffContainer。没有在这一普通路径看到物理阵营层变更；空地变化属于入场资格而不是 side 碰撞层。 |
| Entity.SwitchSide #68136、BObject.UpdateSideAndLayer #66531 | `0x180741cd1–0x180741d40` 更新 side/layer 后发事件；`0x1806b660b–0x1806b66f2` 按 side 设置根 GameObject.layer。AuraAbility.RestartAuraBySideType #95044 的 `0x180fc5f33–0x180fc6005` 有按目标 sideType 选定并开关碰撞器的入口，但本次未闭合该入口的通用调用者／回调顺序。 |
| Entity.set_mapLayer #67940 | `0x18074d18d–0x18074d193` 普通体直接写入字段，不合成退出事件。 |

**结论与限定：** 在仍有物理接触、未卸载的普通路径中，入场资格变化不会使已成立接触自动失效（例如新增禁选状态，或伊桑光环内地面目标变为空中但仍发生同一碰撞接触）；初次未通过资格的目标则由周期 ticker 重试。迷彩不等于 TargetFree：前者不是该组普通 validator 的独立入场限制，后者仍按实际来源关系检查。来源/受方空间缺席终止接触沿用造型仪证据。

阵营变化能改物理碰撞层；mapLayer 与 Unity layer 不是一项，也都不同于项目 AIR/GROUND。当前入口和退出均读取当前层，因此仅凭 setter 或几何连续不能保证原生何时发出（或过滤）旧接触的退出。没有验证这个边界的真实回调实验。项目采用当前可表达的 side／空间存在／区域作为候选，motion/category/TargetFree/职业等作为初次入场谓词；现有项目无切阵营和独立 mapLayer 模型，不制造未证实的回调特殊情形。按项目 Tick 重试，非复制 native 10 Tick 周期的调度。以上是项目近似与原生直接证据的区分。

## 复查

从仓库根运行，客户端输入为 config 指纹所示安装，替换 `$game`：

```sh
python docs/research/evidence/effect-recharge-and-contact-20261206/contact-boundary/extract.py \
  --game "$game" --out /tmp/contact-config.json
UV_CACHE_DIR="$PWD/.cache/uv" uv run --locked --offline .agents/skills/arkbattle-native-research/scripts/native.py \
  --game "$game" --out /tmp/contact-branches.json disasm \
  95010 95029 95039 95040 95041 95044 95065 95066 95081 95093 \
  77918 77919 77297 77300 77304 80550 67908 67940 68241 68136 66531
```

可用相同指纹的本机已缓存 capstone 5.0.7 环境直接执行 native.py。字段可用其 type 子命令核对 `Torappu.Battle.TargetOptions`、`Torappu.Battle.Layers`、`Torappu.Battle.Abilities.AuraAbility`、`Torappu.Battle.Abilities.AuraAbilityRealCheck/TargetEnterExitRealCheckHandler`。
