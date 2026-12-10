# 伏击客（Ambusher）

## 分支特性与一级模组

- 基础（已实现）：地面部署、零阻挡；一次普通攻击选择范围内所有合法地面敌人而非单一目标。物理、法术伤害分别可用 50% 概率闪避，受选嘲讽等级降低（-1）而非不能被选中。原表 `character_table.char_355_ethan` 的 `prob=0.5`、`blockCnt=0` 及[伊桑实际绑定](../../../../research/evidence/operator-memo-bindings-20261208/ethan.md)；闪避资格见 [Case 38](../../../../research/cases/38-damage-classification-and-permissions.md)。
- AMB-X（已实现）：用当前攻击范围形成接触减速区域，敌方移速降低 20%；原表 `uniequip_002_ethan`、`uniequip_002_mizuki` 等隐藏天赋 `10.move_speed=-0.2`。伊桑实际光环以普通地面敌人为接触对象，应用最终移速倍率，不是停顿或攻击命中附件。
- AMB-Y（待接入）：水月、阿斯卡纶、八幡海铃的 `uniequip_003_mizuki`、`uniequip_003_ascln`、`uniequip_002_tmoris` 一级 `prob=0.65`，替换基础闪避概率而非固定减少伤害 65%；个体装备解析及绑定待核。

## 共享程序与边界

- [trait.ts](../../../../../src/content/operators/specialist/ambusher/trait.ts) 的 `evasion(chance)` 安装标准物理／法术闪避；已有概率参数可表达 Y 的公示数值，不意味着该模组已接入。低嘲讽、零阻挡是标准资料及能力配置。
- [targeting.ts](../../../../../src/content/operators/specialist/ambusher/targeting.ts) 的 `candidates`、`targets` 选择当前范围内全部合法 DEFAULT 地面敌人并按创建顺序输出锁定名单；实际攻击类别、每目标附带效果及释放时序由具体程序负责。
- [module.ts](../../../../../src/content/operators/specialist/ambusher/module.ts) 的 `moduleHooks(id, scale)` 使用公共接触光环，初次接触资格独立于普攻选敌（迷彩不排除），同名 DEFAULT 组竞胜、离场撤销本来源子项。接触成立后的资格变化、移除和接替见[接触边界补核](../../../../research/evidence/effect-recharge-and-contact-20261206/contact-boundary/README.md)；后续 X 角色的同名键、技能范围变化及接触规则以实际绑定核实。
- 不把某干员的束缚、周期伤害或攻击类型推广为分支天赋；个体攻击程序仍显式提供自身伤害及时间轴。

## 已接入干员

- [伊桑](ethan.md)：基础、AMB-X 及两技能。

## 分支验收

- [ambusher.test.js](../../../../../test/content/operators/specialist/ambusher/ambusher.test.js)：基础双类型闪避／低嘲讽、地面群攻、X 同名光环交接及离场清理；不代表已验收 Y 模组。
