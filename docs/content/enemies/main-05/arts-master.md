# 法术大师 A1、A2

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/main-05/arts-master/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-05/arts-master/unit.ts)支持 `enemy_1041_lazerd` 和 `enemy_1041_lazerd_2` 的等级 0 飞行配置，均使用[无人机转向和运动学刚体](../README.md#飞行与受选层)。

## 攻击与弹道

[两型普攻](../../../../packages/battle/src/content/enemies/main-05/arts-master/action.ts)均在圆内按仇恨锁定一个普通地面或空中目标。受阻时同一能力改选阻挡者，沿用原冷却。客户端 26-11-27 的 Attack 动画原长 17 帧，第 7 帧发射，缩放上限 1。

| 绑定 | 默认半径 | 弹道 |
| --- | ---: | --- |
| [A1](../../../research/evidence/enemy-e3-a-20261211/config.json#L8149) | 1.8 | [projectile_lazerd](../../../research/evidence/enemy-e3-a-20261211/config.json#L13072) |
| [A2](../../../research/evidence/enemy-e3-a-20261211/config.json#L8597) | 3 | [projectile_lazerd_2](../../../research/evidence/enemy-e3-a-20261211/config.json#L13696) |

两型均为每秒 15 格、寿命 10 秒的[单体追踪弹](../../../../packages/battle/src/content/enemies/common/projectile.ts)，可以减速、消除。命中时按当前攻击力 100% 造成远程法术伤害，发射者离场后回退发射时攻击力。参见 [PRTS A1](https://prts.wiki/w/法术大师A1) 与 [A2](https://prts.wiki/w/法术大师A2)。

## 已验证入口

卫戍协议 `escaped_single` 和 `escaped_multi` 的首波首片段动作 7 各产生五只 A1。A2 已按指定 ID 构造，动态候选及悬赏投放留给模式层。
