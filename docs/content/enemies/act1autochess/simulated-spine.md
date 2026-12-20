# 假想敌：骨刺

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act1autochess/simulated-spine/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act1autochess/simulated-spine/unit.ts)支持 [`enemy_9008_acbunn` 等级 0](../../../research/evidence/enemy-e1-a-20261211/configuration.json#L2087) 的步行配置。卫戍协议 V3_1_1 非教学[隐匿池](../../../research/evidence/enemy-e1-a-20261211/configuration.json#L5139)包含此特殊队长。11 个模式将其列入禁用名单，另 14 个未列，具体抽选和随队投放归模式层。

## 隐匿决定攻击模式

[开关](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L11716)初始开启，受阻及接战期间关闭。项目以受阻时启动的行动表示接战，提前解阻时等本次接战结束再恢复，普通远射不破隐。[两个形态](../../../research/evidence/enemy-e1-a-20261211/holder.json#L2600)每 9 Tick 检查有效隐匿，反隐和独立隐匿来源都参与。形态变化取消未完成行动，保留普攻冷却和已发弹道。

[普攻](../../../../packages/battle/src/content/enemies/act1autochess/simulated-spine/action.ts)基础周期 120 Tick，半径 2，地面单体或多目标法术追踪弹，速度每秒 10 格，寿命 10 秒。Horror 从自身范围按仇恨取至多 3 人，同轮共用命中样本。Cute 取 1 人，接战时以阻挡者为输入。两种攻击原长均为 45 帧，缩放上限 1。客户端 26-11-27 的 Horror 用 Attack_A，第 16 帧出手，Cute 的 SimpleUnitAnimatorHooker 将 Attack 改到 Attack_B，第 22 帧出手。

[关键回归](../../../../packages/battle/test/content/enemies/act1autochess/simulated-spine.test.js)
