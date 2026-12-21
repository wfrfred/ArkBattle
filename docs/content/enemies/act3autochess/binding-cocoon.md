# 淤困之茧

## 出生与受击

[参数](../../../../packages/battle/src/content/enemies/act3autochess/binding-cocoon/parameters.ts)支持 [enemy_9036_acweb 等级 0](../../../research/evidence/enemy-e1-c-20261211/tables.json#L4614)。[本体](../../../../packages/battle/src/content/enemies/act3autochess/binding-cocoon/unit.ts)独立配置时为普通茧。[父级网弹召唤](../../../research/evidence/enemy-e1-c-20261211/holder.json#L3521)由调用方提供目标格和强化判定，出生在格心，步行路线等待 9999 秒，不登记波次等待、统计及出口扣血。强化茧持有来源为父级的 `acweb_2[mark]`，由 `isEnhanced` 查询，仅区分外观。项目约定已出生的茧独立存续，父级退场不回收。

[默认模式](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L33127)没有普攻。定向核对本地 `battle/enm_pfb_37.6396b6.ab` 的 9036，动画器为 EmptyAnimator，无需行动帧。根节点 CircleCollider2D 零偏移、半径 0.1、单位缩放，沿用标准受击圆。ColliderHolder 的胶囊宽 0.2、高 0.4、纵偏移 −0.1，用于物理碰撞。地面、阻挡体积 1、移速锁定 0，免疫传送及[失衡、浮空](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L28742)。

## 捆绑与离场

[捆绑](../../../../packages/battle/src/content/enemies/act3autochess/binding-cocoon/bundling.ts)按[图鉴地块描述](../../../research/evidence/enemy-e1-c-20261211/tables.json#L766)取同根格。[筛选器](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L23615)覆盖我方地空八职业干员，检查不可选中。按[光环配置](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L28127)组合禁止阻挡、强制缴械和禁止启动技能。每只茧独立维护接触关系，离格解除，重入可再缚。以光环子项保留茧与被缚者的对应关系。[被缚者退场](../../../research/evidence/enemy-e1-c-20261211/holder.json#L3694)时，对应来源茧无击杀者死亡。茧先被击破则只清理自己的捆绑。

[存续](../../../../packages/battle/src/content/enemies/act3autochess/binding-cocoon/existence.ts)读取[天赋黑板](../../../research/evidence/enemy-e1-c-20261211/tables.json#L4804)，基础嘲讽 1 再加 1。每满一秒以自身为来源，按当时生命上限的 4% 结算[普通真伤](../../../research/evidence/enemy-e1-c-20261211/holder.json#L3667)，可被挡伤。独立的[存续效果结束](../../../research/evidence/enemy-e1-c-20261211/holder.json#L3920)按 EXPIRED 移除自身。项目按登记顺序先结算 25 秒期限，再处理同帧周期伤害。

[定向测试](../../../../packages/battle/test/content/enemies/act3autochess/binding-cocoon.test.js)覆盖筛选、离格与重入、撤离反杀、同格多茧独立解除、父退场后强化保留、提前击破、首跳挡伤和独立到期。
