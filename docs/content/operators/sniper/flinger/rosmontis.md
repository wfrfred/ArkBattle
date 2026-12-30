# 迷迭香与战术装备

## 支持范围

[迷迭香](../../../../../packages/battle/src/content/operators/sniper/flinger/rosmontis/unit.ts)（`char_391_rosmon`）支持普通战斗合法养成、全潜能、三技能 1–10 级、BOM-X（`uniequip_002_rosmon`）及 ISW-α（`uniequip_003_rosmon`）各三级。S3 携带战术装备 `token_10012_rosmon_shield` 及其登场技能 `sktok_rosmon`。

验收见[投掷手](../../../../../packages/battle/test/content/operators/sniper/flinger/flinger.test.js)与[迷迭香](../../../../../packages/battle/test/content/operators/sniper/flinger/rosmontis.test.js)。

## 关键机制与依据

- 普攻保留 A/B 逻辑分支，首弹按 FX 索引分别使用小写键 `projectile_chr_rosmon_a` 和 `projectile_chr_rosmon_b`。
- [普通攻击](README.md)的 A/B 首轮随机，之后交替，均为 63F/16F。首弹瞬达，后续以每次等待开始时的动画比例缩放 0.15 秒，在原落点逐枚发射。所有弹均不能减速或消除，已发射弹独立存续。
- 歼灭战装备提供固定物穿，按精英、潜能与 BOM-X 的有效天赋候选读取。感知稳定在有基础职业术师在场时给自己和一名可受选术师加 8% 攻击。首批随机，若尚未选中则按后续接触顺序选择。受益者离场不递补，术师归零时才重置。见[天赋与模组](../../../../research/cases/81-flinger-first-hit-and-aftershocks.md#天赋及模组)及[原表](../../../../research/evidence/b4-flinger-20261211/tables.json)。
- **S1 思维膨大**与普攻共享攻击机会，攻回自动替换。首击名单中每人先受一次有源 NORMAL/NONE 法伤，再结算物伤。法伤与余震共用本轮来源命中判定。
- **S2 末梢阻断**自回手动，可空开，基础间隔增加 50%。起手锁地面输入点并立即发射，特性段数再加二。每弹自出生起等待 1.2 秒，在半径 1.5 内重查地面目标，每人每段独立掷 20% 晕眩，再结算物伤。技能动画 36F 事件不控制首发。
- **S3 “如你所愿”**自回手动，先尝试召唤再切换攻击，基础间隔减半。每轮按 0.17 秒前摇，释放时重选至多两名实际被阻挡者，优先自家装备所挡。锁定空中目标的首弹也能打空中，余震仅地面。旁体无需被阻挡，重叠中心分别结算。见[攻击与附伤](../../../../research/cases/81-flinger-first-hit-and-aftershocks.md#攻击与附伤)和[能力组件](../../../../research/evidence/b4-flinger-20261211/prefabs.json)。
- [战术装备](../../../../../packages/battle/src/content/operators/sniper/flinger/rosmontis/summons/unit.ts)仅在选择三技能时随普通编队开局登记为零库存隐藏卡。隐藏卡只接受三技能专用的免费 `quote` 实例。战术装备初次落格与重部署均要求低地近战位或低地全位，地格条件为空或普通，支援槽也必须空闲。技能开启时在有效范围内逐次选择合法空位，优先有地面敌人的格子，每格取最低仇恨代表比较，再比较距其他敌人的距离，平手随机。至多两件，无格仍开技能。零费、零部署位、挡二、禁疗且两项自然回复归零。无常规攻击，登场 4F 后对自身格地面敌人施加晕眩并发起零倍率近战物伤。阻挡期间令敌方 DEF −160。每件绑定召唤者和本次技能激活，任一结束即清除。见[战术装备证据](../../../../research/cases/81-flinger-first-hit-and-aftershocks.md#战术装备)及[登场动画](../../../../research/evidence/b4-flinger-20261211/token-animation.json)。

## 取舍与未核实项

- 普通战斗仅应用 ISW-α 的攻击、攻速面板。集成战略专属附伤、追加晕眩判定、附加职业、额外装备召唤和强化均不启用。
- 逐段等待按 [Case 7](../../../../research/cases/07-action-timing-and-animation.md) 的 30Hz 固定等待取整。S3 的引导动画与无动画键的每轮攻击分别处理，Begin、Loop 和 End 不给攻击另加等待。装备黑板的 25 秒不作为固定寿命。依据[归档](../../../../research/evidence/b4-flinger-20261211/README.md)静态路径，未做客户端实机逐帧比对。
