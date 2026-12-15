# “暴躁铁皮”

## 支持范围

- `char_618_acrbot`，不屈者。支持普通战斗的各合法养成、双天赋、唯一技能 S1 各级和 UNY-X（`uniequip_002_acrbot`）各阶段。绝食和阻挡来源减伤见[分支契约](README.md)。原表没有 S2、S3 或专属召唤物。
- 验收见[暴躁铁皮测试](../../../../../packages/battle/test/content/operators/defender/juggernaut/rage-ironhide.test.js)与[分支测试](../../../../../packages/battle/test/content/operators/defender/juggernaut/trait.test.js)。

## 关键机制与依据

- **酋长之威**按天赋键 `1` 解析，精二增加一个阻挡名额并前伸一格，精二 60 级起前伸两格。常态普攻即按有效阻挡数群攻，合格阻挡者优先，其余按范围仇恨补足。见[角色候选](../../../../research/evidence/b3-juggernaut-20261211/tables.json)与[实际选择器](../../../../research/evidence/b3-juggernaut-20261211/prefabs.json)。
- **荒蛮之心**按键 `2` 解析。仅死亡时在原根格生成独立弹道并缓存当时攻击力，含技能贡献。0.7 秒后按半径 1.7 选择当前地空敌人，忽略迷彩，逐目标先晕眩再结算普通法伤。X 二、三级改倍率或控制时间。寿命取弹道配置，黑板 0.5 秒未被绑定。见 [Case 76](../../../../research/cases/76-juggernaut-barrier-and-death-blast.md) 与[弹道寿命取值](../../../../research/evidence/b3-juggernaut-20261211/native.json)。
- **S1 大丑的愤怒**攻回手动，立即切换攻击模式。攻速周期受基础间隔缩短影响，攻击和生命上限增加，启停按[生命比例与债务](../../../../architecture/vitality.md)重算。仅提供冻结、沉默、晕眩、浮空、小睡和沉睡组合六项标准免疫，不清洗旧效果。见[技能黑板](../../../../research/evidence/b3-juggernaut-20261211/tables.json)和[技能效果](../../../../research/evidence/b3-juggernaut-20261211/prefabs.json)。
- **技能攻击**排除自己，保留同侧不可选限制。只有友方也可起手，敌友地面普通目标共享阻挡优先、仇恨补足的一份名单与一次命中样本。常态与技能攻击原长／释放帧为 48/17 和 30/12，均无最大缩放上限。见[动作帧](../../../../research/evidence/b3-juggernaut-20261211/animation.json)。

## 取舍与未核实项

- 卫戍穿戴数量通常为 4 件、精二 60 级为 6 件，仅影响模式装配。普通战斗不创建装备或库存。
- 死亡弹道按[来源与目标生命周期](../../../../architecture/projectile.md)保留选敌样本，离场后普通伤害来源为空，击杀归属仍指向原宿主；独立爆炸无攻击轮。依据[静态证据](../../../../research/evidence/b3-juggernaut-20261211/README.md)，未验证实机或在线 XLua。
