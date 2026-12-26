# 可露希尔 · Closure

## 支持范围

- [战术家](README.md) `char_4228_closur`，按原表养成、潜能与所选 S1／S2／S3 等级接入，含无模组及 TAC-X `uniequip_002_closur` 1～3 级。编队入口为 [createRosterEffects](../../../../../packages/battle/src/content/operators/vanguard/tactician/closure/talent.ts)。
- [个人验收](../../../../../packages/battle/test/content/operators/vanguard/tactician/closure.test.js)覆盖编队、指挥中心与标记、护盾和产费、远端阻挡、部署返费、借用范围、目标数和迟钝。

## 关键机制与依据

- 精准投放的[指挥中心](https://prts.wiki/index.php?oldid=408488) `token_10066_closur_ourbase` 允许高低地，无普攻，阻挡 2，归点后 15 秒复苏。支援范围依次取 `sktok_closur_ourbase1/2/3` 的 x-5、x-4、x-6。范围内干员及召唤物按主人本次部署取得标记，归点撤去覆盖。标记不改变归属。
- [Case 55](../../../../research/cases/55-tactician-support-and-copy.md) 和[能力选段](../../../../research/evidence/tactician-support-and-copy-20261211/bindings.json)确认阻挡增伤与 TAC-X 分开判断。普通特性认自己的援军或同源标记，最多放大一次。X 的 `closur_e_002_tr` 只减免受益者自己阻挡的来源造成的伤害。
- 极限调度按天赋 2 和 X2／X3 覆写降低本账户 DP 下限，给本账户 rhodes 干员登记 [Card 初始化](../../../../architecture/deployment.md)攻击加成，场下查询与入场共用。
- [递归策略](https://prts.wiki/index.php?oldid=446502)按 `closur_s_1[cost]` 将本次部署此前的施放次数计入总回费，封顶后不再增加。8 秒均分，半间隔首跳。仅开场枚举已标记者，授予同源不叠加的一次抵挡。
- 模型扩展开场加攻和回费，之后每 2 秒产费。标记期间增加防御和阻挡，主人可同时攻击常规范围内或标记者阻挡的两个目标。`closur_s_2[friend]` 仅向范围内新部署干员返费，重叠覆盖时仅取下一帧实际生效的防御效果，按本次部署 COST 乘比例向上取整，免费部署仍取该属性，排除自身与外部特殊移动。
- Q.E.D. 每 1.66 秒产费，缩短攻击间隔。攻击范围合并自身、中心及标记援军的基础范围，保留阻挡直选，通过 [borrowedRange](../../../../../packages/battle/src/content/operators/vanguard/tactician/range.ts) 读取提供者的范围，主副流形均排除复制层。每 9 轮增加一目标，最多增 6。每个目标独立附加 `closur[slow_down]`，仅限敌人类，无正伤要求，同源刷新 3 秒，最多 10 层，遵循[标准迟钝](../../../../research/cases/39-death-attribution-and-attribute-ranges.md)。

## 取舍与未核实项

- 普通形象 ThreePart 首次起手 6T，普通及 S2 主段 30T、12T 释放，使用速度 10 的追踪弹道。S2／S3 开场分别为 10T／15T。S3 主段 15T、4T 释放，零延迟 AttachToTarget 按释放时直接结算。时钟与物理轮级命中采用[项目政策](../../../../architecture/semantics.md)。
- 无方向中心按对称格判定，空间接触按[公共光环](../../../common/README.md)采样。主副流形以默认基础格参与范围并集，归点后不贡献范围。
