# 逐腐兽与疯狂的逐腐兽

[参数](../../../../packages/battle/src/content/enemies/main-11/carrion-hound/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/main-11/carrion-hound/unit.ts)支持卫戍协议 V3_1_1 非教学 DOT 候选 [`enemy_1270_nhstlk`、`enemy_1270_nhstlk_2`](../../../research/evidence/enemy-e3-b-20261211/tables.json#L6224)，等级 0，顶层关卡未列静态出生。后者列入 11 个模式的 inactive 名单，过滤归模式层。

[Default 近战](../../../research/evidence/enemy-e3-b-20261211/config.json#L17202)只攻击阻挡者。Attack 原长 46 帧，第 23 帧释放，缩放上限 1。物理攻击附加 10 秒流血，同组只激活一份。每满 30 帧造成无来源法术伤害，基础值分别为 100、150，经过法抗和常规接收，可以触发受击回技。沉默及逐腐兽离场不清除已附着的流血。

[流血](../../../../packages/battle/src/content/enemies/main-11/carrion-hound/bleeding.ts)仅本笔非致命。在 `vitality.lossCommitting` 按精确请求临时登记优先级 3000，先于免死反应将生命保底到 1，保留原有生命债务及接收量。这个数值是项目排序选择。按[普通治疗接收](../../../research/cases/29-hp-and-ep-healing-settlement.md)，进入 HEALING 接收就结束当前实例，满血零实回也有效。输入零治疗沿项目准入，自然回复、生命调整和元素治疗不解除。见[非致命与满血治疗回归](../../../../packages/battle/test/content/enemies/main-11/carrion-hound.test.js)。
