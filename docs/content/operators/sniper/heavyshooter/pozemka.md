# 鸿雪（Pozemka）与“打字机”

## 支持范围

[重射手](README.md) `char_4055_bgsnow` 及专属 `token_10026_bgsnow_subbow`。支持普通战斗合法养成、三技能各 1–10 级及对应隐藏技能、无模组与 ARC-Y（`uniequip_002_bgsnow`）、ARC-X（`uniequip_003_bgsnow`）各三级。基础证章没有战斗效果。

[个人验收](../../../../../packages/battle/test/content/operators/sniper/heavyshooter/pozemka.test.js) · [分支验收](../../../../../packages/battle/test/content/operators/sniper/heavyshooter/heavyshooter.test.js) · [原表](../../../../research/evidence/b4-heavyshooter-20261211/tables.json)

## 关键机制与依据

- 普攻按[连续攻击会话](../../../common/README.md)处理，首轮发射相位 19/63，续轮 4/48。打字机独立选敌，按自身 3-2 射界、48F/2F 与攻速释放。[动作绑定](../../../../research/cases/82-pozemka-typewriter.md#动作与验收)
- 自动打字机随鸿雪在开局登记一张 UNIQUE 卡，初始库存一，鸿雪在场时才可选，重部署不重置库存或冷却，5 费、零部署位，高台选向，装置类别。按主人精英阶段与等级读自身属性。可手撤，寿命到点或主人离场清理，机器离场起算自身冷却。ARC-Y 二、三级额外攻击只改机器面板，正前倍率与物闪豁免只属于鸿雪。[专属单位与模组](../../../../research/cases/82-pozemka-typewriter.md#专属单位与模组)
- 弱点速记由机器每笔正式伤害公式触发，按机器相对其主人位置选近远档，首笔即受益。两档各自同名取强，独立计时，失手和机器离场不撤销。潜五提高降幅、延长时间。ARC-X 二级起近档从四邻扩大至八邻并提高两档降幅。[模板](../../../../research/evidence/b4-heavyshooter-20261211/holder.json)
- 抑扬格攻回自动，15F 起手后无限期加攻，二者各笔独立掷倍率。抑扬格与锐笔速写按主人本次激活联动现有和迟放的机器，机器不会替主人攻回。[技能联动](../../../../research/cases/82-pozemka-typewriter.md#主人的技能与打字机的隐藏技能)
- 点题自回手动，要求本人 3-1 内有目标，动作开始通知现有机器。本人 48F/16F，机器独立选敌与发射，各自一弹三笔 NORMAL、BUFF、BUFF，共用各自攻击轮样本并逐笔接收。携带即生效的机器再部署系数从离场保留至下次部署。[远程触发与弹体](../../../../research/evidence/b4-heavyshooter-20261211/native.json)
- 锐笔速写自回手动，20F 起手。本人 3-1、30F/4F，按自己 5-1 标记选倍率。机器 4-1、无条件高档。双方基础间隔减 0.6 秒，技能结束恢复普通形态，机器寿命独立推进。[组件](../../../../research/evidence/b4-heavyshooter-20261211/prefabs.json)

## 取舍与未核实项

[Case 82](../../../../research/cases/82-pozemka-typewriter.md) 依据固定表与静态客户端路径，未覆盖运行时热更。正前标记按接触光环采样，机器邻接按正式计算时的两者位置查询。在途弹按[单体追踪](../../../../architecture/projectile.md)保留锁定和轮级命中，来源注销后沿用发射攻击力。点题附伤遵循[资源接收](../../../../architecture/resource.md)的 BUFF 失手规则，ARC-Y 仅禁止最终物理 MISS。
