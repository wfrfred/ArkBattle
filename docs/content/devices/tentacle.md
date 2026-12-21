# 子代 · trap_039_dstnta

[实现](../../../packages/battle/src/content/devices/tentacle.ts) · [验收](../../../packages/battle/test/content/devices/tentacle.test.js) · [PRTS 子代](https://prts.wiki/w/子代) · [本地配置](../../research/evidence/enemy-e1-a-20261211/configuration.json) · [组件](../../research/evidence/enemy-e1-a-20261211/prefabs.json) · [事件](../../research/evidence/enemy-e1-a-20261211/holder.json)

仅覆盖卫戍协议中昆图斯关联的预置装置。测试取 act3autochess 的 h07_04 隐藏实例，直接将解析结果入场。分支激活见[关卡契约](../../architecture/level.md#隐藏预置激活)。装置占用 OCCUPANT，方向为空，不改地块。职业 TRAP，阵营 ENEMY，地面 DEFAULT 类别，生命 3000、攻击 150、双防 0。受击盒沿用占格单位半径 0.25 的约定。

## 生长与离场

- 幼体按[组件](../../research/evidence/enemy-e1-a-20261211/prefabs.json#L2347)和[异常编号](../../research/evidence/core-abnormal-audit-20261209/enums.json)免疫眩晕、沉默、冻结和沉睡，成长时解除。入场安装标准隐匿，反隐可令普通攻击选中幼体。摄食的初始冷却独立于隐匿，提前显形不会提前攻击。
- 采用天赋 1 的 `grow_duration = 12` 秒，PRTS 的 10 秒与本地配置有差异。组件 315480746705436413 到期触发 #526 的 Grow。暂在到期时同时解除隐匿并允许锁定，未补 Start_02 到切换模式的动画时间。
- 同一天赋的 `duration = 35` 秒暂从入场起计，到期按 EXPIRED 离场并释放占位。组件 2951923817643327229 和 #323 支持到期撤离，跨天赋传值、计时起点及死亡表现耗时未闭合。

## 摄食 · sktok_dstnta

组件 1306276176225745534 为持续近战，间隔 1 秒。按 PRTS 装置机制使用独立 Action，执行实例保存唯一目标。自动技能表的 0/1 技力和 999999 秒持续未另建技能循环。

- 按 CircleRange 和周围四格取半径 1 的圆与受击盒相交，常规占格单位覆盖上下左右，排除对角。使用常规敌对、默认类别、地空及受选限制。以实例 ID 升序近似部署顺序，忽略嘲讽。原生半径和 postFilter11 的具体实现未直证。
- 锁定后仅检查目标存活及在场，不重复索敌。目标丢失或控制打断后，在下次可行动时重新锁定。首击暂等满 1 秒，重锁重新计时，未补 Attack_Begin 或 Attack_End 耗时。
- 每秒采样当前攻击和物理命中，按普通近战物伤、神经损伤、不可抵抗的 1 秒眩晕依次处理。神经威力取本次攻击乘预置入口传入的 `ep_damage_ratio`（原关 1），不扣物防。已施加的眩晕独立到期。同步打断后的同击余项和精确解控帧尚未实机验证。
