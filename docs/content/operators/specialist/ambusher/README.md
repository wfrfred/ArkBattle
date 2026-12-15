# 伏击客（Ambusher）

## 分支特性与一级模组

- 地面部署、零阻挡，嘲讽等级 −1。物理、法术伤害各有 50% 闪避概率，仍可被普通选敌选中。依据原表 `char_355_ethan`、`char_437_mizuki` 的属性和特性、[伊桑实际绑定](../../../../research/evidence/operator-memo-bindings-20261208/ethan.md)、[水月 Case 108](../../../../research/cases/108-ambusher-mizuki-postfilter-and-loss.md)及 [Case 38](../../../../research/cases/38-damage-classification-and-permissions.md)。
- 普攻起手按创建顺序锁定当前范围内全部合法 DEFAULT 地面敌人，近战物理群攻共用本轮命中样本。逐目标复验存活与执行身份、读取实时攻击力，锁定后不重选、不转向。攻击间隔和动作占用分开计算。
- AMB-X 已接入伊桑和水月。隐藏天赋 `10.move_speed=-0.2` 对当前范围内地面敌人提供最终移速倍率。伊桑 `ethan_e_trait[slowdown]` 和水月 `miuzki_e_trait[slowdown]` 异名共存，重叠时移速 ×0.64；各自同名 DEFAULT 组仅一份生效。
- AMB-Y 已接入水月。原表 `uniequip_003_mizuki` 一级覆盖 `prob=0.65`，仍只进行一次标准闪避判定。阿斯卡纶和八幡海铃同值，实际绑定待各自接入时确认。

## 共享程序与边界

- [targeting.ts](../../../../../packages/battle/src/content/operators/specialist/ambusher/targeting.ts) 的 `targets` 负责群攻名单，`enemiesInRange` 只提供接触光环的空间候选。光环另行判定初次接触资格。
- [attack.ts](../../../../../packages/battle/src/content/operators/specialist/ambusher/attack.ts) 的 `timing` 和 `strike` 提供单次释放的动画缩放与逐目标物理主伤。各角色声明动作帧数及附件次序，伊桑在主伤前附毒、抽样束缚，水月在主伤后处理附伤和控制。
- [trait.ts](../../../../../packages/battle/src/content/operators/specialist/ambusher/trait.ts) 的 `evasion` 和 `auraHooks` 负责标准双闪避及接触光环入场。[module.ts](../../../../../packages/battle/src/content/operators/specialist/ambusher/module.ts) 的 `resolveSlowScale`、`moduleHooks` 解析与安装 X 减速，调用者提供实际竞争组。X 初次接触忽略迷彩，已建立的接触按[公共接触规则](../../../../research/evidence/effect-recharge-and-contact-20261206/contact-boundary/README.md)维持和清理。水月反移情独立判断地空和禁选资格。

## 已接入干员

- [伊桑](ethan.md)支持双技能、天赋及 AMB-X。
- [水月](mizuki.md)支持三技能、双天赋、AMB-X、AMB-Y 及 ISW-α 常规面板。

## 分支验收

[ambusher.test.js](../../../../../packages/battle/test/content/operators/specialist/ambusher/ambusher.test.js) 覆盖双闪避、低嘲讽、地面群攻、X 同名交接与异名共存、动态范围和 Y 闪避替换。
