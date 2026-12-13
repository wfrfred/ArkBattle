# 维娜·维多利亚的阻挡关系与伤害切换

## 俱以我之名

S3 使用两组候选。第一组从自身通常范围筛地面敌人；第二组 `AllyBlockedAdvancedSelector` 在独立九宫格 `x-4` 选我方单位并沿**这些友方的实际阻挡关系**取敌人，允许被阻挡的空中敌人。被阻者可处于维娜普通攻击范围外。第二组不局限于黄金盟誓，接受的友方类别 mask=7、忽略 allyTargetFree；两路经同一个 `ParallelGroupSelector`、同一个 `max_target` 截止，`sortAsSelectorOrder=false`。构造去重候选并按组合器通常规则排序，不能各路分别取上限再叠加，亦不能把九宫格解释为攻击该区所有敌人。S3 是本人独立的多目标近战真实攻击。黄金盟誓的单目标近战真实攻击、阻挡和生命均由各自 Token 承担。[配置批次](../evidence/arts-fighter-20261211/README.md)；[PRTS](https://prts.wiki/w/维娜·维多利亚#技能)。

召唤器使用 `token_10040_siege2_vlion`、同一九宫格地块、低地和可部署检查，`limitTargetNum=false`，继承主人朝向；不是只召唤一只，也不在后续空出来的格子持续补生。技能结束或维娜离场均有 `KillTokens` 路径。单只召唤物死亡不会终止技能；召唤物实际携带 HealFree，按项目仅限制普通选疗。原表精二90级召唤物 HP4000、ATK500、DEF300、RES0、阻挡1、间隔2.5秒、费0。由技能直接放置，不走玩家手牌部署。[黄金盟誓](https://prts.wiki/w/黄金盟誓)。

## AFT-Y 与首次战栗

`uniequip_003_siege2` 把 `p1` 配给本体、`p2` 配给自己的 Token，各自安装 `siege2_e_003_trait`。阻挡变化事件37先终结该提供者旧的派生效果，再对其当前阻挡者附加 BuffDB 的 `weak[inf]`，派生随父结束；由此可直接使用跨来源竞争的普通脆弱（10%），在该阻挡关系转移或提供者离场时撤销。该借用范围与 S3 用来扩充攻击名单的全部友方范围不同。普通其他队友只提供 S3 选敌关系，不提供该脆弱。[装备绑定](../evidence/arts-fighter-20261211/equip-bindings.json)；[标准脆弱](38-damage-classification-and-permissions.md)。

T2 及 Y 升级的首次标记在来源事件61（成功接收后、HP 提交前）检查敌人、同来源标记及有效战栗免疫，再施加战栗、建立绑定来源的标记并条件性打断阻挡攻击。已有免疫时不占用这次资格，可在后续免疫消失后再次尝试。Y2/3 的额外倍率由与施加战栗不同的 `p3/p4` 分别装在本体及召唤物上，检查目标当前 `DISARMED_COMBAT`；召唤物可以对其他来源的有效战栗增伤，无需复制持有者的首次战栗天赋。倍率与接收侧普通脆弱分别结算；普通 100 点伤害面对 Y3 阻挡并已战栗的目标可按 1.10 × 1.15 放大。首笔是否已吃增伤依事件61的实际附着和先后，不能用“首次实扣 HP 后才施加”代替。[Holder 摘录](../evidence/arts-fighter-20261211/holder.json)；[战栗与行动中断](08-action-eligibility-and-interruption.md)。

S1 的普通法术主笔与十字五格 `x-5` 地面真实横扫有独立 Ability。主 `MeleeAttack` 为 MAGICAL，键 `atk_scale_2` 默认 1；`ActionToOwner` 触发另一个 `aoePure` 的 PURE／NORMAL 近战，使用 `atk_scale`（专三1.8），无目标数上限。不能把主笔也转真或对全体复制主法伤。真实子能力独立，在自身的主伤害类型上不抽物理／法术命中率；与从现有来源输出回调生成的附伤不同。[选中组件](../evidence/arts-fighter-20261211/prefabs.json)；[普通攻击的命中样本](38-damage-classification-and-permissions.md)。

## 2026-12-13 补核 · 提交前的战栗倍率

[同一 Holder 的事件 61 优先级](../evidence/arts-fighter-20261211/event-61.json)给出 `siege2_e_003_t_2` 为 0，`siege2_e_003_t` 为 −1000。结合[事件 61 的实际位置](27-attack-additions-and-damage-events.md)，按优先级降序推导，首笔成功接收的伤害可先施加战栗，再检查当时的有效状态进行放大。举例而言，100 点普通伤害已经过 10% 脆弱，若 Y3 在本笔新施加了有效战栗，应按 110 × 1.15 计 126.5。在来源输出时提前检查会漏掉这一笔；预先计入倍率则可能改变目标屏障的消耗。该结论是静态推导，未做实机验证。

[模板的敌人等级分支](../evidence/arts-fighter-20261211/holder.json#L974)在创建战栗前将普通敌人的 `not_combat_normal` 或精英、领袖的 `not_combat_elite` 写入 `not_combat`。按 [Y2](../evidence/unit-classification-20261114/config/static-inputs.json#L2761)、[Y3](../evidence/unit-classification-20261114/config/static-inputs.json#L2923) 和原表 `uniequip_003_siege2` 的潜能条件，普通敌人为 4／6 秒，潜三起为 5／7 秒，精英及领袖始终为 8／12 秒。增伤倍率取各自的 `10_root`，与阻挡脆弱分开读取。

项目在 [来源结算](../../architecture/resource.md#接收工作值数值固定与取消) 接入上述两项处理。首击先登记本次部署的标记再施加战栗，防止中断接战攻击时同步重入。以不含其他倍率的 100 点伤害为例，屏障吸收 40 后，Y3 首击成功施加战栗，提交 60 × 1.15 = 69。目标轮已取消时不进入来源轮。
