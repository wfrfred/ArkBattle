# 怒潮凛冬（Zima the Raging Tide）

## 支持范围

[实现](../../../../../packages/battle/src/content/operators/guard/earthshaker/zima-the-raging-tide/)支持 `char_1051_headb2` 普通战斗的合法养成、潜能、三技能各档、无模组及 HMR-X（`uniequip_002_headb2`）三级。使用标准部署卡，无编队效果。高台冲击为延迟效果，无专属召唤物。见[分支契约](README.md)与 [L4 验收](../../../../../packages/battle/test/content/operators/guard/earthshaker/zima-the-raging-tide.test.js)。

## 关键机制与依据

- **汹涌怒火**精一解锁。`headb2_t_1[damage_scale]` 只放大特性副目标的防后物理伤害，X 二、三级覆盖该系数。普攻与技能先写入本锤名单或人数、安排高台传播，再按名单顺序结算直接伤害。副伤仅对本笔物理公式的输出工作值乘算，进入接收前撤销修正。以溅射圆重叠地块的高地属性选格，不要求可部署或有人占据。每格独立按 `x-5` 重新选地面敌人，精二先附停顿，再逐人读实时攻击力、按 `attack@splash_atk_scale` 过防。多格可分别命中同一人。
- **万众巨潮**跟随技能实际激活，全场八基础职业干员获得攻防加成，含自身和技能中入场者。`headb2_t_2[filter_tag]` 只对 `student` 加倍，单有 `ursus` 不加倍。见 [Holder](../../../../research/evidence/earthshaker-20261211/holder.json)。
- **誓不低头**手动直接开启，切换攻速和攻击力。技能模式与普攻均为 27/54 帧，继续触发高台。
- **绝不罢休**普通攻击及技能攻击每次按初始高台数回复技力，遵守阻回。自动请求后需 15 帧未付费开场。首次生效 16 秒，之后取 `headb2_s_2[second]` 的攻防值并无限持续。重新部署恢复首次。范围 2-5，攻击 20/54 帧。上述攻击均等待 OnAttack，`_maxAnimScale=-1`，按[普通时序](../../../../research/cases/07-action-timing-and-animation.md)缩放。
- **无可抵挡**一次付费、一次命中采样。固定 277 帧动作在 33、84、133、182、233 帧释放，可空地启动。每锤重查前格 `1-5` 的主目标，围绕固定前格补入半径 1.5 的地面名单。没有主目标时圆内目标仍按副伤结算。第 j 锤攻击加成为 `atk_base + (j−1) × atk_step`，与光环相加。初始高台仍按半径 1 取格，各锤独立沿四邻高地再传 j−1 层，逐格去重。高台系数另乘技能加成，控制换为束缚。本体离场停止传播。
- 选择、时序与公式见 [Case 66](../../../../research/cases/66-earthshaker-splash-and-highland.md) 和[配置、动画及调用证据](../../../../research/evidence/earthshaker-20261211/README.md)。

## 取舍与未核实项

按静态普通路径，高台伤害为 SPLASH / NONE，来源是凛冬，击杀者和攻击轮命中样本均为空。各笔 HMR-X 读取指定攻击或技能的当前名单，即使原执行结束也会读取接替的当前名单，无执行时按零处理，十字波受害者不参与计数。首次延时 0.1 秒，续层 0.125 秒，按 30 fps 分别取 3、4 Tick。未核验线上热更。
