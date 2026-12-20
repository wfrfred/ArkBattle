# 元核孽生者与异光体孽生者

[参数](../../../../packages/battle/src/content/enemies/act34side/nucleus-broodling/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act34side/nucleus-broodling/unit.ts)支持卫戍协议 V3_1_1 非教学 [`enemy_1439_dslntf`、`enemy_1439_dslntf_2`](../../../research/evidence/enemy-e3-c-20261211/tables.json#L3395)，等级 0。两型均未列顶层静态出生。普通型有 ELEMENT 候选及[模式模板覆写](../../../research/evidence/enemy-e3-c-20261211/tables.json#L5796)，异光体有活动效果引用。模板数据由调用方传入。

Default 无普攻。[临战触发](../../../research/evidence/enemy-e3-c-20261211/config.json#L16601)在首次进入生命伤害接收时生效，护盾抵挡仍能触发。只跳过当前路线按进入计时的等待点，移速倍率加 400%，基础移速从 0.25 提高到 1.25。临战后才以 [Skill_Attack](../../../research/evidence/enemy-e3-c-20261211/config.json#L15937) 近战物理攻击阻挡者，原长 53 帧，第 16 帧释放，缩放上限 1。

[临战光环](../../../research/evidence/enemy-e3-c-20261211/config.json#L15687)半径 2.5，地面和空中普通目标进入满 1 秒起每秒承受神经损伤。同组竞争，离开或来源退场清除。基础表为 500 或 600 攻击力的 10%，普通型使用卫戍模板时为 400 的 5%，即抗性前 20。两型免疫沉默。见[临战实现](../../../../packages/battle/src/content/enemies/act34side/nucleus-broodling/talent.ts)与[等待、抵挡和覆写回归](../../../../packages/battle/test/content/enemies/act34side/nucleus-broodling.test.js)。

[另一光环](../../../research/evidence/enemy-e3-c-20261211/config.json#L16708)与特殊阻挡触发要求 `trap_156_dsshell[core]`。本次[模式调查](../../../research/evidence/enemy-e3-c-20261211/README.md)未找到赘生甲壳生产者，未接入该专属切换、自伤和处决。普通阻挡不触发这些行为。
