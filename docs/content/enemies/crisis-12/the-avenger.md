# “复仇者”

`enemy_1539_reid` 等级 0，区别于[复仇者](../initial/avenger.md)。[原表](../../../research/evidence/enemy-e2-b-20261211/configuration.json#L3878)及 9a712102 的 [rune_14-01](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/rune/level_rune_14-01.json) 波次 0、片段 5、动作 3，无覆写。[测试](../../../../packages/battle/test/content/enemies/crisis-12/the-avenger.test.js)按真实 ID 构造，用原地图和路线 22 验证本体，测试略过 tile_road 的 damage、cd_min、cd_max，未验证地块伤害、整关、合约词条或卫戍。

## 血线与复生

[Prefab](../../../research/evidence/enemy-e2-b-20261211/prefabs.json) Enemy 400789019534564446。地面步行，阻挡体积 1，免疫沉默和睡眠。四个模式均对阻挡者近战物攻（Default Combat 3130566388650941534，26-11-27 的 Attack 为 52 帧，第 20 帧命中，缩放上限 1）。AtkUp 8717803163410046046、检查器 −5299964527742084002 在生命比例 ≤ 50% 时给攻击乘项 +180%，回到线以上失效。按当前生命结算，跨冲刺和复生保留，默认减伤为 0。

RebornTalent −7525665506728469410 仅一次，沿用[同体复生](../../../../packages/battle/src/content/enemies/mechanics/rebirth.ts)。致命时解除阻挡和冲刺，等待 5 秒，仅末 50% 时间插值，最终生命由 Reborn.hp_ratio 独立决定，回到 11500，仍满足血线。恢复后无额外无敌，Reborn 与 Default 共用相同普攻和 Rush 参数。

## Rush

[两组绑定及路线身份](../../../research/evidence/insert-patrol-20261107/reid/README.md)中，技能 3494449756850953310、148811028299717726 在模式 0、2 启用，初冷 0。EntityOnRouteTrigger 1204238559074262110、−5460058093813162914 结合普通敌对可选、地面、DEFAULT、半径 1.5 圆形范围和目标所在地格，按 [postFilter 11](../../../research/evidence/b7-merchant-20261211/filter-type.json#L743) 取最近一个。按[既有 Search 记录](../../../research/evidence/insert-patrol-20261107/reid/native.json#L14851)用当前导航线段和目标格相交判断，涵盖平滑寻路跳过的中间格。

[Holder 6518](../../../research/evidence/enemy-e2-b-20261211/holder.json) 由受术者提供格子，在施法者普通路线当前索引前插入无偏移 MOVE，保留已走进度、后续路点和出口。经过插点即继续原路。6517、6514 分别进入模式 1、3，移速乘项 +200%，4.5 秒后撤销并回到 0、2。加速期限和到达插点独立，期间仍可被阻挡和近战。

项目按[路线控制权](../../../architecture/navigation.md#控制选择与计时)区分普通路线和覆盖路线。普通路线（Main 或 Alternative）控制移动时才能沿当前导航线段选敌。前摇结束时，只有起手时的普通路线仍控制移动才插点。若恐惧或吸引已接管移动，保留其目的地，跳过插点，照常进入加速并在结束后计冷却。此交互未实机确认。

Skill_Begin 为 17 帧，无攻击事件。[首形](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L16793)前摇可以被眩晕打断。[复生后](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L12654)的 `_immuneStunWhenAffecting` 为 1，项目将眩晕免疫绑定到本次 Rush 执行，结束后加速期间可再受晕。原生免疫起止帧未实测。项目在未受阻时启动 Rush，受阻时走近战。在动画完成时读取锁定目标的当前格，失效不补选，回到常态后计 5 秒独立冷却。受阻时的技能优先级、精确释放帧、切模期间冷却推进、同距及擦角裁决未实机确认。[Case 31](../../../research/cases/31-route-operations-and-state.md#L127) 未发现本体插点与巡逻回边的交集，不改写 GOTO 程序。
