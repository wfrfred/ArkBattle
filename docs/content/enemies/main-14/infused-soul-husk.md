# 注能魂灵法骸 / 粹影魂灵法骸

[参数](../../../../packages/battle/src/content/enemies/main-14/infused-soul-husk/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/main-14/infused-soul-husk/unit.ts)支持卫戍协议 V3_1_1 非教学 [`enemy_1431_lrmzrd`](../../../research/evidence/enemy-e4-c-20261211/tables.json#L3936) 与 [`enemy_1431_lrmzrd_2`](../../../research/evidence/enemy-e4-c-20261211/tables.json#L4156) 等级 0。[后半场特殊敌池](../../../research/evidence/enemy-e4-c-20261211/tables.json#L4572)中前者权重 10，后者权重 0。两型均有涡流和对应魂灵残迹的随队配置，粹影型没有确认的普通抽选出生路径。本体不生成随队单位。

## 接战与拾魂

[Default](../../../research/evidence/enemy-e4-c-20261211/config.json#L13984) 的 Combat 绑定[物理近战](../../../research/evidence/enemy-e4-c-20261211/config.json#L8290)，只攻击阻挡者。基础间隔 3.5 秒，客户端 26-11-27 的 Attack 原长 36 帧，第 13 帧命中，速度与缩放上限均为 1。另一法伤动作绑定 NeverTrigger，不参加选择。携带法球时仍能近战。

[接触光环](../../../research/evidence/enemy-e4-c-20261211/config.json#L14347)沿用[魂灵残迹的拾魂规则](focusing-soul-remnant.md#普攻与拾魂)。[未满三层](../../../research/evidence/enemy-e4-c-20261211/config.json#L22897)才处决半径 0.25 内新接触的同阵营、地面、带生效标记的[魂灵涡流](soul-vortex.md)。[拾魂](../../../../packages/battle/src/content/enemies/mechanics/soul.ts)不受沉默影响。

## 巫术旋流

[召唤](../../../../packages/battle/src/content/enemies/main-14/infused-soul-husk/fireball.ts)要求有魂且在场法球未满三个，优先于近战。初冷 0，施法结束后[独立冷却 15 秒](../../../research/cases/39-death-attribution-and-attribute-ranges.md#L226)，受迟钝影响。沉默阻止启动，不清除已有法球。[Skill](../../../research/evidence/enemy-e4-c-20261211/config.json#L11083) 固定 45 帧，第 14 帧[消耗一层魂](../../../research/evidence/enemy-e4-c-20261211/config.json#L22863)并在面向前方 0.65 格生成一枚，释放前中断不耗魂。

[公转](../../../research/evidence/enemy-e4-c-20261211/config.json#L21163)随来源当前位置更新，半径 0.9 格，每秒逆时针 50 度。每帧以 0.45 格半径检查[敌对地空普通目标](../../../research/evidence/enemy-e4-c-20261211/config.json#L19412)，忽略迷彩，同帧碰到多个按仇恨取一个。碰撞取当前攻击力，注能型造成 100%、粹影型造成 120% 法术伤害。[命中一次即消失，来源失效也停止](../../../research/evidence/enemy-e4-c-20261211/config.json#L18168)。每枚法球在来源上占一个[计数名额](../../../research/evidence/enemy-e4-c-20261211/config.json#L22714)，以弹体生命周期表达[减层解锁](../../../research/evidence/enemy-e4-c-20261211/config.json#L22638)。见[满三锁技与碰撞解锁回归](../../../../packages/battle/test/content/enemies/main-14/infused-soul-husk.test.js)。
