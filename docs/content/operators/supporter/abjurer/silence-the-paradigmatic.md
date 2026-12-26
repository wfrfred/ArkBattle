# 淬羽赫默

## 支持范围

普通战斗全部合法养成、潜能、三技能及 BLS-X／Y 三级，含 S2 夜灯。共性见[护佑者](README.md)，个人验收见 [L4](../../../../../packages/battle/test/content/operators/supporter/abjurer/silence-the-paradigmatic.test.js)。

## 关键机制与依据

- [Case 97](../../../../research/cases/97-abjurer-sanctuary-and-bubbles.md)与[天赋模板](../../../../research/evidence/b6-abjurer-20261211/holder.json)确定无声砥柱按已失生命整百分点分档，每 0.1 秒复查，最多 70 档。换档拆旧再装标准庇护。S3 改本体基数，夜灯另算，同一受者取最强。丰润羽翼低于半血立即按来源攻击力给自然回复，每秒重采，达到半血或离圈撤销。X 高阶的生命上限增益无血线条件，莱茵生命两项均翻倍。
- Y 高阶在入圈已低血或 `damage.beforeReceive` 预判本笔将严格低于半血时发盾。额度取本体当前生命上限，莱茵生命翻倍。按本次赫默部署和受益卡记录，受益者再部署不重发。标准屏障在 `decrease.receiving` 以 −1000 接收，能抵触发伤害，离圈保留。生命流失可触发但不被抵扣，负向调整不触发。
- [技能绑定](../../../../research/evidence/b6-abjurer-20261211/prefabs.json)与[动画](../../../../research/evidence/b6-abjurer-20261211/animations.json)确定弹速 8，普攻及 S1 为 48/20F，S2、S3 为 48/19F，只有 S3 先等待 5F 再付费。S1 提攻击，选用 S2 时普通编队开局登记零库存夜灯卡，每次发动提攻速并给同一卡补一份库存。夜灯全位、零费零人口、装置受选，按同级被动给周围八格庇护。手撤返同卡并进入 5 秒冷却，窗口结束或主人离场清场清库存，重开延用冷却。见[附属卡](../../../../research/cases/24-deployment-cost-and-supply.md)和[原表](../../../../research/evidence/b6-abjurer-20261211/tables.json)。
- S3 [以卡记录整场两次开启](../../../common/README.md)，手关照计。次数耗尽后停止常规技力回复，再部署也不能重新发动。每次仅救一个范围内干员，允许禁疗。按[原生事件 27](../../../../research/evidence/b6-abjurer-20261211/holder.json)在 `vitality.lossCommitting` 的 −1000 检查已有不死及更早救援，本笔保底 1 HP，后续由标准不死保护。离圈、手关或赫默离场不影响已授予的不死。

## 取舍与未核实项

无卡预置单位按实例记录。脚本直接移除不经过减少提交，同源伤害仍可救援。采用项目 30 Hz 调度与普通追踪弹规则，未验证客户端热更。
