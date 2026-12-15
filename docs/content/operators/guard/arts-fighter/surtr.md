# 史尔特尔（Surtr）

## 支持范围

- `char_350_surtr`，S1～S3、熔火、余烬、无模组及 `uniequip_002_surtr`（X）、`uniequip_003_surtr`（Y）各阶。基础特性见[术战者](README.md)，个体验收见 [surtr.test.js](../../../../../packages/battle/test/content/operators/guard/arts-fighter/surtr.test.js)。

## 关键机制与依据

- 熔火读取天赋 1 的固定法穿。余烬按[归零竞争](../../../../research/cases/60-surtr.md)处理，已有不死或先行救命时保留资格。第一次胜出时保留 1 HP，等该笔实损提交后才进入持续不死，沿用当前部署与技能。两阶段按 `request` 和 `received` 同时匹配，复用请求的嵌套伤害若有独立接收结果，不会提前开始倒计时。到期强制撤回并返费，提前离场不再触发。
- S1 烈焰魔剑与普通攻击共享时钟，强化轮内的来源击杀事件按 `surtr_s_1` 强制回满技力。普通击杀和保命成功均不触发。普通与强化攻击都用 Attack 的第 12/39 帧。
- S2 熔核巨影延长前方范围，按 `attack@max_target` 选敌。只有释放时一名有效目标才开启本轮倍率，来源击杀后撤销。依据 `surtr_s_2[critical]`、`[kill_one]` 与 `[refresh]`，Skill_2 第 13/39 帧。
- S3 黄昏在 18 Tick 开场结束后提高生命上限并以新上限施加治疗。每 0.2 秒按当时上限结算一次递增的生命流失，满 60 秒达到最高速率，仍可触发余烬。依据 `skchr_surtr_3`、BleedingDamagePerSec 和 Skill_3_Loop 的第 12/40 帧、1.3 倍动画速度，动作时长缩放上限为 1。

## 取舍与未核实项

- 依[原生绑定证据](../../../../research/evidence/arts-fighter-20261211/README.md)，基础、X 和 Y1 的余烬限制普通选疗，Y2/3 的替换程序另给攻速且没有该标志。此差异依据静态配置，未实机复核。
