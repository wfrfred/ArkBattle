# 斥罪

## 支持范围

- `char_4065_judge`，不屈者。支持普通战斗的各精英阶段、潜能、信赖、双天赋、S1–S3 各级，以及 UNY-X（`uniequip_002_judge`）、UNY-Y（`uniequip_003_judge`）各阶段。绝食、阻挡来源减伤与邻格条件见[分支契约](README.md)。
- 验收见[斥罪测试](../../../../../packages/battle/test/content/operators/defender/juggernaut/penance.test.js)及[分支测试](../../../../../packages/battle/test/content/operators/defender/juggernaut/trait.test.js)。

## 关键机制与依据

- **律法卫士**在入场、本人击杀和 S3 生效时补充同一笔自身屏障。每次取当时有效生命上限计算新增量和三倍上限。达到或超过上限时不再补充，生命上限下降不扣旧余额。耗尽后仍能继续补盾。X 二、三级提升入场和击杀比例。见[原表天赋 1 与模组候选](../../../../research/evidence/b3-juggernaut-20261211/tables.json)及 [Case 76](../../../../research/cases/76-juggernaut-barrier-and-death-blast.md)。
- **荆棘环身**只认自身有效正余额。优先级 0 以当前攻击力同步反击敌对来源，沿用来袭的攻击方式及命中样本。外层进入接收后即使已取消仍可触发，反击也会继承失手。自身屏障在 −1000 才扣额，因此恰好破盾仍会反击，反杀补盾可以抵挡本次来袭。Y 二、三级提升反伤倍率。见 [Holder #5553–5554](../../../../research/evidence/b3-juggernaut-20261211/holder.json)。
- **S1 一锤定音**用同一攻击时钟自动替换。扣除一份后，剩余至少一份才蓄力，随后清空余量。首次释放前失去锁定目标，按 [ReplacementSkill 的退款配置](../../../../research/evidence/b3-juggernaut-20261211/prefabs.json)只退一份费用。蓄力先尝试晕眩，额外法伤和近战物理主段依次独立结算，两者共享本轮命中并同受蓄力公式倍率。失手不阻止尝试晕眩。见 [Holder #5550–5551](../../../../research/evidence/b3-juggernaut-20261211/holder.json)。
- **S2 坚心苦修**立即停普攻并获得标准庇护，自第 0.9 秒起每秒以当前根格为中心重选 3×3 地面目标，逐笔发无攻击轮的法伤。技能期间只放大新获得的屏障。见 [judge_s_2 的 aoe 与 shield_scale](../../../../research/evidence/b3-juggernaut-20261211/prefabs.json)。
- **S3 披荆斩棘**受击回复在屏障前结算。手动请求后等待 8 帧开场，支付时补盾，增加攻击、基础攻击间隔和嘲讽，切换专用普攻。结束撤销贡献并保留余盾。普攻、S1 满蓄和 S3 的动画原长／释放帧依次为 48/17、35/9、48/14，最大缩放为 1。见[实际绑定](../../../../research/evidence/b3-juggernaut-20261211/prefabs.json)及[动作帧](../../../../research/evidence/b3-juggernaut-20261211/animation.json)。

## 取舍与未核实项

- 屏障沿用[伤害接收权限](../../../../architecture/resource.md)，不拦生命流失或生命调整。反伤显式传递来源、击杀归属和命中上下文。Y 的再生刷新边界见[分支契约](README.md)。
- 依据[静态证据](../../../../research/evidence/b3-juggernaut-20261211/README.md)及[项目时序政策](../../../../architecture/semantics.md)，未运行客户端或验证在线 XLua。
