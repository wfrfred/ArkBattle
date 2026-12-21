# 假想敌：茧

## 支持范围

[构造参数](../../../../packages/battle/src/content/enemies/act3autochess/simulated-cocoon/parameters.ts)识别[普通版 `enemy_9035_acspider`](../../../research/evidence/enemy-e1-c-20261211/tables.json#L4068)与[隐秘核心版 `enemy_9035_acspider_2`](../../../research/evidence/enemy-e1-c-20261211/tables.json#L4322)。[h07_09](../../../research/evidence/enemy-e1-c-20261211/tables.json#L9014)、[h08_05](../../../research/evidence/enemy-e1-c-20261211/tables.json#L10207)及各自的 `_s` 引用等级 0，无覆写。[回归](../../../../packages/battle/test/content/enemies/act3autochess/simulated-cocoon.test.js)从目录以真实 ID 出生，覆盖本体至[淤困之茧](binding-cocoon.md)的派生路径，未验证整关。

[本体](../../../../packages/battle/src/content/enemies/act3autochess/simulated-cocoon/unit.ts)地面、自缚、免疫失衡、禁挡，见[常驻标记](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L24708)。根碰撞盒偏移 (0, 1)，半宽 2.475、半高 1.475。按[根格](../../../../packages/battle/src/content/enemies/act3autochess/arena.ts)分左右场，中心列不参与。技能独立冷却，结束后保留普攻进度，忽略沉默。就绪顺序为[悲惨之雨](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L29478)、[淤困捕食](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L31226)、普攻。

## 行动与判定

- **普攻**。[普通](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L25396)和[强化](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L23826)均按 Attack 57 帧、第 17 帧发射，基础周期 2.5 秒。起手按各场当前生命值从高到低取可选地面单位，每侧 3／4 人，全局最多 6／8 人。每人一枚远程物理弹。强化版[毒](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L23770)在弹体接触后独立施加，持续 5 秒，每秒 50 真伤。同键续期保留首跳时钟。测试以受伤的大血量目标区分当前生命值与上限，另验第四人、首跳和来源退场后的毒伤。
- **淤困捕食**。[Net](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L27760)首等 15 秒，冷却 25 秒。以可选地面干员触发，Skill_1 共 63 帧。按[释放前更新目标](../../../research/cases/02-action-and-projectile-phases.md)在第 31 帧重新从[八职业](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L25113)分侧抽取，每侧 2／3 人，全局最多 4／6 人。普攻和[网弹](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L38025)速度均为每秒 10 格，寿命 10 秒。[召唤](../../../research/evidence/enemy-e1-c-20261211/holder.json#L3521)独立于伤害，命中时在仍有效目标的当前格生成 9036。测试覆盖延后入场、移动、目标撤退、来源死亡和两版分侧上限。
- **血线闪避**。[Holder 4415／4416](../../../research/evidence/enemy-e1-c-20261211/holder.json#L3202)在入场时取最大生命值，每档 25%。在[普通伤害接收事件 10](../../../architecture/hook-priorities.md#resourcehpdecreasereceiving)及每秒检查时读取当前生命值，严格低于门槛才下移一档。每次新增同组 DEFAULT 的 15 秒物法闪避，普通 50%、强化 80%。接收时本笔扣血尚未提交，新闪避也不回溯本笔。测试核对等线、跨两档、下一次受击和周期补档、到期及两版概率差异。
- **悲惨之雨**。仅强化版拥有，首等 25 秒，冷却 30 秒。按[顺序组](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L25828)选侧，施法开始时锁定。[覆盖](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L24358)持续 25 秒，攻速 −50，每 0.5 秒[真伤 75](../../../research/evidence/enemy-e1-c-20261211/holder.json#L3483)，等待完整间隔再首跳。[附着](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L22893)包含空中和不可选的敌对普通单位。按侧每 Tick 检查接触，侧内换格视作连续接触，离侧、到期或本体退场撤销。[rainingSide](../../../../packages/battle/src/content/enemies/act3autochess/simulated-cocoon/rain.ts)直接读取有效范围。测试核对技能优先级、后入场、离开再入、退场清理及单侧和双侧选取。

## 推断与边界

- [图鉴](../../../research/evidence/enemy-e1-c-20261211/tables.json#L670)写有伪装。两版常驻标记和血线附件均未见功能迷彩，当前只安装物法闪避。
- Net 的 postFilter 14 按同批选择器推断为每侧随机不放回。网弹在来源失效后仍飞行，按发射时变体独立召唤。原生 host 对父退场后派生与强化的影响未闭合。
- 两侧均为 AlwaysTrigger，且[子能力](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L26349)允许空目标。项目按可选地面目标判断触发，先左后右轮替，单侧可用时连续选该侧，双空等待。Skill_2 长 55 帧，无攻击事件，按等待事件和零预延迟配置推定在动作末帧铺雨。空侧处理与实际铺雨帧均未实测。
