# 待部署区的在手、参与列表与状态隐藏

2026-12-13，服务于 [Case 24](../../cases/24-deployment-cost-and-supply.md#2026-12-13-三个选卡条件与外部隐藏)。PC x64 的 DLL SHA256 为 `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`，metadata v29 为 `b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`，原表镜像为 `9a71210244df6a1db918b9637a43418c4727a5fd`。

| 核查问题 | 取证入口 |
| --- | --- |
| 六个 getter、派生类、隐藏键及默认开关 | [布尔表达式与槽位](getters.md) |
| 卡进不进底层数组、禁用符文如何写入、手动部署、排序和冷却 | [牌组和状态变化](sideeffects.md) |
| 实际调用、选择之后的二次判断、职业、锚点、交换与成功次数 | [四类消费者](filters.md) |
| 不同卡牌输入能否通过各个原生过滤器 | [18 组离线单卡判别](verify.md) |
| 奎隆、机械师、夜莺及其他非教学来源 | [外部隐藏与状态派生](external.md) |

## 对照输入

[contrast.json](contrast.json) 给出关卡、职业、基数和排除动作的原表摘录。按 files 所列镜像相对 `zh_CN/gamedata/` 的文件路径与哈希复核。

- `excel/stage_table.json` 的 `/stages/{stageId}` 给出 code、levelId、difficulty、description。取 levelId 小写对应的关卡文件，核对 `/runes/2` 与 `/predefines/characterCards`。6-16、7-17、RI-EX-7 三个突袭分别禁用医疗、近卫与术师、重装。用实际生效的难度符文、已传入本方普通编队、未附加隐藏的情形作对照。不能从牌组构造反推线上编队一定下发每张禁用牌。
- `excel/character_table.json` 取 `/{id}/name`、`/{id}/profession` 和最后一阶段最后一帧的 `data.cost`。费用算例指定潜能 1、无其他修正、未涨费。交换后继看[原生费用次序](../../cases/24-deployment-cost-and-supply.md#各费用参数的修改时点)。
- 对 `battle/buff_template_data.json` 逐对象查 `$type` 的类型名以 `+ExcludeDeckCardFromBattle` 结束者，七处只涉及书刀（TRAP）。永久不列出样本来自[此面向敌组件](../b4-artilleryman-20261211/prefabs.json)的 `/result/85/value`。其职业为 TOKEN。两者都不能冒充八职业角色的正反例，组件本身也不证明战中一定构造了相应的牌。

## 证据范围

各页附原生选段或复跑方法。离线执行覆盖 getter、DeckSelector.Verify 及其职业检查。实际关卡名额、招募、出战与结算差异来自静态调用和配置的组合推演，未运行完整关卡，未验证线上远端配置和活跃 XLua。仅讨论战术效果，排除教学和纯界面行为。
