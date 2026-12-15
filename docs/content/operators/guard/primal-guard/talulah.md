# 塔露拉 Talulah

## 支持范围

- 本源近卫 `char_4247_oxi`。普通战斗支持全部合法养成、潜能、两项天赋与三技能 1～10 级。当前[原表](../../../../research/evidence/b3-primal-guard-20261211/tables.json)无模组、专属召唤物或编队效果。
- [参数解析](../../../../../packages/battle/src/content/operators/guard/primal-guard/talulah/parameters.ts) · [单位与部署卡](../../../../../packages/battle/src/content/operators/guard/primal-guard/talulah/unit.ts) · [个人验收](../../../../../packages/battle/test/content/operators/guard/primal-guard/talulah.test.js)

## 关键机制与依据

- **绝不妥协**。阻挡优先单体近战法术普攻。自身有效法术伤害按正接收量追加灼燃损伤，含反击、足迹及簇火法术段。精一开始，部署或普通攻击完成后等待 3 秒，再每 0.5 秒蓄一层，最多六层。法术和元素 HP 伤害按输出时层数增幅。仅普通及强化普攻完成时扣一层，多目标共扣一次。[Case 72](../../../../research/cases/72-primguard-transport-and-retaliation.md#从实际伤害派生元素损伤) · [攻击完成附件与蓄力模板](../../../../research/evidence/b3-primal-guard-20261211/holder.json)
- **我即火焰**。精二在场时监听全场敌方灼燃爆发前通知，立即尝试脚下格，并在随后 5 秒随入格和周期续期。仅可步行的低地，排除陷坑。每来源最多 25 格，满额仍能刷新已有格。地面敌人进入后每 0.3 秒按实时攻击力结算一次法术 BUFF。离开即停伤，伤害实例保留两拍，同来源重入续接原相位。隐匿、不可选和无敌时不结算伤害。[地块监听与数据流](../../../../research/evidence/b3-primal-guard-20261211/prefabs.json) · [足迹与同源检查](../../../../research/evidence/b3-primal-guard-20261211/holder.json)
- **照霎白夜** `skchr_oxi_1`。自回自动施放，预检单体，释放时按主目标当前所在格重选地面敌人。共用一轮法术命中，失手仍可对具备路线的目标施加可抵抗恐惧。未绑定额外足迹。[技能组件](../../../../research/evidence/b3-primal-guard-20261211/prefabs.json) · [恐惧](../../../../architecture/effect.md)
- **阂断骤雪** `skchr_oxi_2`。自回五充能，受击时按 +1000 优先级尝试。排除环境、生命流失、BUFF、友方来源和防御窗口内重入。已取消仅接受 MISS、HIT_FAILED。成功时本笔可变物理或法术量乘 0.1。独立标准庇护先维持 90%，0.2～1.3 秒原位线性衰减，保留同强时的登记顺序。[反击与庇护](../../../../research/cases/72-primguard-transport-and-retaliation.md#塔露拉的反击与庇护)
- 反击输入半径 1，地空皆可，失效时按阻挡优先补选地面中心，空选也能启动。释放时以中心半径 0.9 重选地空，忽略隐匿，单独抽取本轮命中。每笔物理或法术反击在[来源应用通知](../../../../../packages/battle/src/content/common/actions/damage.ts)按正接收量的 5% 自疗，含过量部分，先于死亡确认和伤害完成通知。发动即叠攻防，最多五层，刷新共享 5 秒计时，每次到期掉一层。有层时普攻按阻挡容量选敌。[选择器与叠层配置](../../../../research/evidence/b3-primal-guard-20261211/prefabs.json)
- **日冕重烈** `skchr_oxi_3`。手动引导、停普攻、同场限一席，可手停。普通段和半程过载起段各立即发一波，之后每 80／60 帧发射。沿部署方向覆盖 5／最多 13 行，边缘平移补足，后探最多 11 格、出界延伸 5 格，单格行也发射。[波次模板](../../../../research/evidence/b3-primal-guard-20261211/holder.json)
- 簇火碰到首名合格地空敌人时，以其为中心半径 1.5 爆炸。碰撞免疫仅跳过触发碰撞，仍可被波及。发射缓存攻击力，跳过普通来源公式，保留有效来源输出及击杀归属。命中时逐人判断灼燃恢复，恢复中改为元素 HP 伤害。同波按目标身份记录，后续命中降至 15%，下波重置。停技后在途弹继续，簇火与足迹均无攻击轮命中样本。[弹道行为](../../../../research/evidence/b3-primal-guard-20261211/prefabs.json) · [碰撞体](../../../../research/evidence/b3-primal-guard-20261211/colliders.json)

## 取舍与未核实项

- 依[实际动画](../../../../research/evidence/b3-primal-guard-20261211/char_4247_oxi-animation.json)和组件绑定，普通与强化 Attack 按攻速缩放 36／11 帧，Skill_1 固定 36／10 帧，Skill_2_Cambat 原长 42 帧、第 5 帧释放，按 39 帧预算缩放。引导动画不延后起波。采用[项目 Tick 与二维空间政策](../../../../architecture/semantics.md#已确认的项目政策)，证据来自静态普通路径，未做实机测量。
- 反击与标准庇护同在 [HP 减少接收轮](../../../../architecture/resource.md)派发，保证新庇护能压下旧候选且不会再次减免触发笔。依[缺口 #10](../../../../architecture/gaps.md#10-真实弹道发射者)，普通来源为空时用击杀归属近似弹道来源。足迹触发异质源石虫盾反伤时，可能优先反击虫，原生空输入可选另一名正在阻挡的敌人。
