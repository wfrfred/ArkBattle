# 铃兰

## 支持范围

`char_358_lisa`，三项技能、两项天赋及 DEC-X、DEC-Y 全阶段。见[个人验收](../../../../../packages/battle/test/content/operators/supporter/decel-binder/suzuran.test.js)和[分支验收](../../../../../packages/battle/test/content/operators/supporter/decel-binder/decel-binder.test.js)。

## 关键机制与依据

- 技力光环·辅助含自身，与同类标准技力光环取强。DEC-X 的 y-2 固定格检查独立加速自身自然回技。高阶模组另给合格辅助攻击倍率，技力光环竞争不影响该加成。
- 画地为牢检查当前模式范围内任意来源的有效停顿。命中与光环分阶段推进，首笔附加停顿的法伤可能尚无脆弱。DEC-Y 高阶的攻击最终倍率与标准虚弱分组独立。切换模式时清理上一模式的天赋接触。
- S1 全力以赴自动增加攻击和攻速，保留 43 帧、第 14 帧出手的普攻。S2 儿时的舞乐自动常驻，切换至 52 帧、第 24 帧出手的多目标攻击，专一开始可锁三人。
- S3 狐火渺然停攻并切换至 y-8。接触敌人获得持续停顿，画地为牢的脆弱与专属降攻均放大相对 1 的差值。友方各自接触满一秒才首次采样铃兰当时的攻击，此后每秒更新自然回复，禁疗不阻断。离开或结束技能撤销对应贡献。
- 证据见 [Case 96](../../../../research/cases/96-decel-binder-chain-and-link.md)、[实际挂载与模板](../../../../research/evidence/b6-decel-binder-20261211/README.md)及 [PRTS 铃兰](https://prts.wiki/index.php?oldid=446568)。

## 取舍与未核实项

DEC-X 固定格按[项目离散时间约定](../../../../architecture/semantics.md)逐 Tick 检查。S3 的循环动画事件不驱动回复，范围效果随技能启停，未模拟首尾表现动画和帧内事件抢先关系。
