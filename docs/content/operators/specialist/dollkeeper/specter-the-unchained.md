# 归溟幽灵鲨（Specter the Unchained）

## 支持范围

- `char_1023_ghost2`，普通战斗全部合法养成、潜能和天赋，S1～S3 各十档。PUM-X、PUM-Y、ISW-α 对应 `uniequip_002_ghost2`、`uniequip_003_ghost2`、`uniequip_004_ghost2`，均支持三级。ISW-α 保留面板和普通天赋，不启用集成战略限定效果。
- 替身沿用[傀儡师](README.md)同一 Unit 和 Card，没有独立召唤物。组队时须加入 [createRosterEffects](../../../../../packages/battle/src/content/operators/specialist/dollkeeper/specter-the-unchained/talent.ts) 的开场效果。
- [分支验收](../../../../../packages/battle/test/content/operators/specialist/dollkeeper/dollkeeper.test.js) · [个人验收](../../../../../packages/battle/test/content/operators/specialist/dollkeeper/specter-the-unchained.test.js)

## 关键机制与依据

[Case 103](../../../../research/cases/103-dollkeeper-specter-exchange-and-transform.md) 汇总原表、PRTS、能力绑定和原生方法。以下模板及事件号见[归档证据](../../../../research/evidence/b7-dollkeeper-20261211/README.md)。

- 本体普通地面近战单攻，36F 动画、12F 释放。替身无普攻，过渡各 60T，替身持续 20 秒。Y 的生命上限仅在替身期间乘加，入场满血，返身开始时同比撤销。X 的替身攻击加成在替身完成时生效。
- 拥抱自我（#809）在 `DOLL` 完成回调中挂接，对中心九格的合格地面敌人立即减速，逐目标接触 27T 后首击，此后每 30T 以实时攻击力造成有源 BUFF 法伤，不回受击技力。离区或返身撤销，重入重新计时。X2/3 强化减速与倍率，天赋键 10 在返身完成后非强制回复 8/15 SP。
- 阿戈尔的深邃（DeckBuffTalent）按本账户卡定义的 `abyssal` 资格包含自己，生命上限覆盖场下与已部署干员。Y2/3 另给实际部署单位标准 `spRecover`，同组取强。编队作用域保留至解除，切形清洗和本人撤退不移除。后加牌按相同规则接入。
- S1（#805、ExchangeHpRatio）支付后立即选中心九格内生命比例最低的其他可选友方干员，含地空及满血目标。先取双方比例和上限，再按自身、对方顺序提交互为来源的有符号 HP 调整。非致命保护限本笔，正常债务规则保留。无目标仍占用 30T，之后继续强化普攻。
- S2（`skchr_ghost2_2`，#808）手动发动，普通攻击沿用原时钟。技能激活期间增加攻击与攻速，并绑定标准不死。结束时撤销三项效果，仅自然结束且仍为在场本体时直接请求入替身，满血也切换。手撤或取消不触发。
- S3（#807）开场 10T 后攻、生命上限与攻击间隔一起变化。按有效阻挡容量优先选阻挡者，再从范围内补足。每个目标结算前重读双方生命比例。目标比例不低于自身时先追加同轮命中的物理伤害，否则先流失自身当时上限的 3%，再检查原轮和目标是否仍可结算主伤。自损为 LOSS，跳过来源公式，允许致命切形。

## 取舍与未核实项

- 按[动画记录](../../../../research/evidence/b7-dollkeeper-20261211/animations.json)和部署方向采样 S3 的 66F 攻击，左右 25F、上下 22F 释放。普通与技能攻击均随攻击周期缩放。固定换形及交换按标称 Tick 处理。
- 采用当前静态绑定。模式专属物法增减伤、第二笔替身法伤、救援及投射场不参与普通战斗。未验证热更。
