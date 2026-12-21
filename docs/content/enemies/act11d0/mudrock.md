# 泥岩（敌方）

[PRTS 图鉴 MR](https://prts.wiki/w/泥岩%28敌方%29)，首发「沃伦姆德的薄暮」。[参数](../../../../packages/battle/src/content/enemies/act11d0/mudrock/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act11d0/mudrock/unit.ts)支持[敌人表](../../../research/evidence/enemy-e2-a-20261211/tables.json#L3255) `9a712102` 的 `enemy_1511_mdrock` 等级 0、1。地面步行，阻挡体积 1，重量 6，免疫沉默和[沉睡](../../../research/evidence/enemy-e2-a-20261211/config.json#L12791)。

## [普攻与充能](../../../../packages/battle/src/content/enemies/act11d0/mudrock/action.ts)

仅攻击阻挡者，单体物理近战。[Holder 168](../../../research/evidence/enemy-e2-a-20261211/config.json#L14783) 在有效攻击释放时给自身叠一层永久充能，按[前置附着顺序](../../../research/cases/27-attack-additions-and-damage-events.md)先加攻再读取本击攻击力。每层 +60%，最多六层，首击 1.6 倍，封顶 4.6 倍。伤害被屏障完全吸收也能叠层。换目标、破盾和补盾保留层数。

[六个模式](../../../research/evidence/enemy-e2-a-20261211/config.json#L12459)共用普攻时钟。[Holder 172](../../../research/evidence/enemy-e2-a-20261211/config.json#L15129) 在攻击前按已有层数切档，0 至 4 层用 Attack_1，5 至 6 层用 Attack_2。两者按 30 fps 均第 34/60 帧释放，缩放上限 1。无其他修正时持盾周期 90 Tick，无盾 135 Tick。可用 `chargeCount(battle, host)` 读取当前层数。

## [法术屏障与补盾](../../../../packages/battle/src/content/enemies/act11d0/mudrock/shield.ts)

| 等级 | 基础生命 / 攻击 | 每份额度 | 总额度 | 首次 / 后续冷却 |
| --- | --- | --- | --- | --- |
| 0 | 45000 / 800 | 5500 | 16500 | 17 / 17 秒 |
| 1 | 55000 / 1000 | 6667 | 20001 | 15 / 15 秒 |

**1 级首盾假设**　[1 级天赋](../../../research/evidence/enemy-e2-a-20261211/tables.json#L3696)的裸键 `dynamic`、`max_hp`、`attack_speed` 优先于继承的 0 级 `shield.*`，首盾每份取 6667。原生天赋对裸键的回退未证。补盾独立读取技能黑板。

[出生被动](../../../research/evidence/enemy-e2-a-20261211/config.json#L12157)和 [RefreshShield](../../../research/evidence/enemy-e2-a-20261211/config.json#L10804) 共用 [Holder 173](../../../research/evidence/enemy-e2-a-20261211/config.json#L15288)。按 a、b、c 顺序替换自身三份屏障。仅最终法术伤害依次扣减额度，单笔余量可穿层并溢出到生命。物理和真实伤害绕过屏障。持盾时生命上限 +50%、攻速 +50，残盾刷新时只保留一份加成。前两份耗尽仍保留加成，[末份耗尽](../../../research/evidence/enemy-e2-a-20261211/config.json#L15599)才撤销。净化移除末层同样撤销加成。生命上限变化按[项目规则](../../../architecture/attribute.md)保留当前生命比例。

补盾无需外部目标，优先于同时就绪的普攻。Skill_2 第 22/40 帧重建屏障。[施法期间](../../../research/evidence/enemy-e2-a-20261211/config.json#L10111)免疫失衡和眩晕，结束或中断即解除，并按 [Case 08](../../../research/cases/08-action-eligibility-and-interruption.md)重新计时。普攻冷却独立推进。动作帧取自客户端 26-11-27 的 `enemy_1511_mdrock.skel`，正式配置记录能力绑定，未收录骨骼事件。原生空挥、特殊闪避的附着和切档时钟重挂未单独验证，沿用项目有效目标与连续普攻规则。

## 卫戍协议入口

[悬赏 enemyeffect_b_4](../../../research/evidence/enemy-e2-a-20261211/tables.json#L3988)指定泥岩为悬赏目标。[关卡扫描](../../../research/evidence/enemy-e2-a-20261211/README.md)没有固定出兵引用或覆写，实际投放等级及倍率未定。[本体测试](../../../../packages/battle/test/content/enemies/act11d0/mudrock.test.js)从指定 ID 和等级入场。投放、结算与奖励归模式层。按 [Case 110](../../../research/cases/110-bounty-boss-protection-phase-and-movement.md)，本模式没有[占据目标](../../../research/evidence/enemy-e2-a-20261211/config.json#L12602)留声机，省略 `occupy`，不会在 35 秒时空放。
