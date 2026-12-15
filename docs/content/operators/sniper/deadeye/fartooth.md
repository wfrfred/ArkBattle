# 远牙

## 支持范围

- `char_430_fartth` 的普通战斗部署牌、普攻、双天赋、三个技能及 DEA-X／Y（`uniequip_002_fartth`、`uniequip_003_fartth`）各三级。按[原表](../../../../research/evidence/b4-deadeye-20261211/tables.json)解析合法培养、潜能和技能等级，无专属召唤物。
- [个人验收](../../../../../packages/battle/test/content/operators/sniper/deadeye/fartooth.test.js)覆盖凝神重计时、屏息的物理权限、普攻与技能续射、模组联动、阻挡与范围切换。低防优先和距离公式见[神射手](README.md)。

## 关键机制与依据

- **凝神**从精一起入场即生效，攻击加成与技能在同一乘区。受到成功应用且接收量为正的伤害后失效，再次受伤从头等待。闪避、抵挡、归零和生命流失不重置。X 升级提高攻击加成并缩短等待，Y 升级缩短等待，额外攻速随凝神一起失效和恢复。见[受伤时点](../../../../research/cases/28-damage-hooks-and-event-granularity.md)和[被动共用开关](../../../../research/evidence/b4-deadeye-20261211/prefabs.json)。
- **屏息**精二技能生效期间仇恨等级 −1。物理弹在结算时按有效技能状态和公式最终伤害类型取得物理 ignoreMiss，已发出的普通弹也适用。转为法术仍可被闪避，攻击轮失手仍会取消。依据[模板 #910](../../../../research/evidence/b4-deadeye-20261211/holder.json)和[伤害权限](../../../../research/cases/38-damage-classification-and-permissions.md)。
- **S1 迅捷打击·γ型**复用[公共技能](../../../common/README.md#干员公共技能)的攻击、攻速加成，立即切到专属弹道，维持原范围。
- **S2 同盟支援**立即提升攻速，按[Case 79](../../../../research/cases/79-deadeye-range-ammo-and-bombardment.md)将原范围内和被友方实际阻挡的合格敌人合并排序，包含召唤物阻挡。视野不变，解阻后在途弹继续追踪，下一轮重新选择。
- **S3 光羽箭**等待 5 Tick 开场完成才支付、生效并开始计时。攻击力提高，视野为含自身、面向前方的单行，长度取地图行列数较大值。输出时目标碰撞体不与原 3-9 范围相交才追加倍率，与 X 距离倍率在扣防后相乘。结束恢复原范围和普攻，尚在飞行的弹不保留技能倍率。见[直线与额外倍率](../../../../research/cases/79-deadeye-range-ammo-and-bombardment.md#距离范围与低防排序)。
- **DEA-Y**按[模板 #6928](../../../../research/evidence/b4-deadeye-20261211/holder.json)逐笔检查来源伤害成功应用后目标是否存活。存活时请求普通技力回复，取消的伤害不触发，技能阻回仍有效。

## 取舍与未核实项

- [四个攻击能力](../../../../research/evidence/b4-deadeye-20261211/prefabs.json)与[默认骨架](../../../../research/evidence/b4-deadeye-20261211/char_430_fartth-animation.json)一致，首轮和续轮均为 80F 循环、3F 发射，按攻速缩放，无最大缩放上限。切模式重启攻击。弹速 14 格/秒，寿命 10 秒，保留原目标和攻击轮命中样本，来源注销后用发射攻击力回退。两天赋的 `_attachInDummy` 关闭，不加入场下快照。
- 依据[静态取证](../../../../research/evidence/b4-deadeye-20261211/README.md)与[项目时序](../../../../architecture/semantics.md#已确认的项目政策)建模。闪避仍按项目规则抽样，再判定取消权限。未实测客户端同帧顺序。
