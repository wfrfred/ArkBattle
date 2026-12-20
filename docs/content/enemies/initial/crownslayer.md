# 弑君者

[参数](../../../../packages/battle/src/content/enemies/initial/crownslayer/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/initial/crownslayer/unit.ts)支持[原表 `enemy_1502_crowns` 等级 0、1、2](../../../research/evidence/enemy-e2-a-20261211/tables.json#L1918)。普通关卡入口：[1-8](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/main/level_main_01-08.json#L3007) 第 0 波、片段 4、动作 1，等级 0，路线 15，含六次等待。

## 接战

仅受阻时行动。空闲时优先尝试 [blink](../../../../packages/battle/src/content/enemies/initial/crownslayer/blink.ts)（优先级 1），初冷及后续冷却均为 15 秒，按[敌人技能独立计时](../../../research/cases/08-action-eligibility-and-interruption.md#4-攻击周期与敌人技能-cooldown-不应混用)，不重置普攻。沉默禁止启动闪现，不禁止普攻。未能闪现时，对阻挡者作单体物理近战攻击。

客户端 26-11-27 的 [UnitMode](../../../research/evidence/enemy-e2-a-20261211/config.json#L2191) 仅 Combat 绑定 [MeleeAttack `875480564149237476`](../../../research/evidence/enemy-e2-a-20261211/config.json#L4806)。`enemy_1502_crowns.skel` 的 Attack 映射速度 1，动画 1 秒，攻击事件 0.46667 秒，即 30 Tick 中第 14 Tick 释放，缩放上限 1。基础间隔来自原表（2.8 秒）。

## 闪现

[EnemySkill `-277223773051767068`](../../../research/evidence/enemy-e2-a-20261211/config.json#L4529) 的 familyMask 为 2，未忽略沉默。[ActiveBuffAbility `-9148723253252606236`](../../../research/evidence/enemy-e2-a-20261211/config.json#L2066) 提供 1 秒 BLOCK_FREE（flag 3）；[ActionToOwner `-5489531179543054620`](../../../research/evidence/enemy-e2-a-20261211/config.json#L3293) 在事件 4 执行默认距离 BlinkNode。[原生路径核验](../../../research/evidence/enemy-e2-a-20261211/README.md#L9)确认沿路线预测、验证落格可通行后才解除既有阻挡，且未开启跳过消失点。

项目按瞬发处理：从当前位置沿生效路线及当前导航折线消耗黑板 `dist`（1.5 格），保留路线偏移和已采样的移动点。合法落地后解除阻挡、接续路线并独立禁挡 1 秒。只跨过走完的 MOVE，遇到等待、消失等指令停在前一移动点，交回路线解释器；不预抽后续随机偏移，不重置已开始的等待。当前无可预测的移动段或落格非法时，保留阻挡与技能就绪机会。

特殊检查点的逐项推进、失败时禁挡与冷却的先后、演出占用和免伤窗口尚未核实。上述停点和失败处理是保守约定，不额外授予免伤。见[场景](../../../../packages/battle/test/content/enemies/initial/crownslayer.test.js)。
