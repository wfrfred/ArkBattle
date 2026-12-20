# 扎罗，“狼之主”

[原表 9a712102](../../../research/evidence/enemy-e2-b-20261211/configuration.json#L3388) 的 `enemy_1535_wlfmster` 仅有等级 0、1，均为地面步行，阻挡体积 1。对照[图鉴](../../../research/evidence/enemy-e2-b-20261211/configuration.json#L335)与 [rogue6_c-6 的 0/1/0](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/roguelike/ro6/level_rogue6_c-6.json#L3996)，该出兵为等级 0、无覆写。这里只验[本体](../../../../packages/battle/test/content/enemies/act21side/zaaro.test.js)。

## 第一形态

- [Passive 7788975342904075871](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L21278) 与 [Holder 2527](../../../research/evidence/enemy-e2-b-20261211/holder.json#L2093) 给眩晕免疫和物理、法术减伤 30%，按庇护处理。两形态均免疫失衡。[Combat 1451794747816863327](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L14473) 只打阻挡者，A_Attack 第 14/43 帧近战物伤。
- [FearCage 3948099625929926239](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L17002) 读 spData 的 TIME、初始 0、每秒 1、上限与消耗 55，独立于属性 spRecoveryPerSec=0。空闲且有目标时付费，施法中沿用 TIME 自然回复，原生首发帧未证。按 [367340257403004511](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L12696) 的 duration_s 蓄力 5 秒，接 A_Skill_End 第 11/30 帧在全场[按仇恨选择](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L18201)最多 3 个地空普通目标，无直接伤害。开始段计入蓄力，按释放时选人，三段精确衔接未证。
- [Holder 2523、2522](../../../research/evidence/enemy-e2-b-20261211/holder.json#L1848) 每个目标独立禁止手动撤退、攻速 −70，仍可死亡或被强制移除。按[客户端流失公式](../../../research/evidence/enemy-e2-b-20261211/README.md#L14)，每满 1 秒按当时生命上限 × 0.3 × min(累计触发次数 / 40, 1) 无源流失，不触发受击回技。每份结束尝试返还 5 SP。存续期间禁止再施技，普攻照常。
- [记录 91004423844456031](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L12422) 与 [Holder 2521](../../../research/evidence/enemy-e2-b-20261211/holder.json#L1672) 在命中时记录扎罗生命比例，提交后严格低于记录值减 0.2 时解开本轮全部牢笼，并禁技 7 秒。每 0.5 秒检查本轮源端标记，全部消失则结束记录，无额外等待。多源同时存在时仅清本次关联，跨扎罗清除未证。

## 复生与第二形态

- [RebornTalent −1934713508665498017](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L9770) 首次致死同体清洗、解笼，40 秒全程线性恢复至满血。按 [−4593726033062795681](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L7022) 同时触发的即时效果及 [Holder 198](../../../research/evidence/enemy-e2-b-20261211/holder.json#L2477)，复生开始时按 [Case 109](../../../research/cases/109-stronghold-enemy-mechanism-contracts.md#L39) 释放当前 wave 等待快照，保留 final 和未执行出兵。按 [FearAura 2371285756053415519](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L15179) 在复生期对半径 1.5 内我方普通单位降 50 攻速，离圈或复生结束撤销。[公共能力包装](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L6157)标无限，跨形态存续未证，按复生作用域处理。
- [Passive2 8410327303473718879](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L22441) 返场无敌 10 秒，攻击 +50%，基础间隔 −1.5 秒。阻挡时攻击阻挡者，自由时按半径 1.25 取地面单体。[MultiMeleeAttack −4794121480363121057](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L6676) 与 [动画替换 7869175289273509471](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L21454) 绑定 B_Attack，按基础间隔将原动画 60 帧缩放至 75 Tick，在原第 19、28 帧对同一目标结算近战物伤，无弹道。

## 血债账款

[原关预置](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/roguelike/ro6/level_rogue6_c-6.json#L4526) 确有 trap_092_vgctrl，尚未装配。[SelectVg −4241401564976060833](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L7578) 按仇恨顺序取一台带 vgctrl 过滤标签、有 SP 能力的装置。按 [Holder 2526](../../../research/evidence/enemy-e2-b-20261211/holder.json#L2291) 在入场时绑定，复生保留，每秒 +1。返场时若无绑定再选一次。[WildCalling −8900657250386647457](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L2081) 返场初冷 5 秒，结束后冷却 40 秒，[自身无 `vgctrl_s[aura]`](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L23449) 时可以启动。没有合格控制器时仍施法并计冷却，跳过技力增加。[Holder 2524](../../../research/evidence/enemy-e2-b-20261211/holder.json#L1993) 持续 5.5 秒，每秒额外 +35，[每 0.5 秒](../../../research/evidence/enemy-e2-b-20261211/prefabs.json#L2630)检查自身标记以中断。用测试装置验收，未接原关控制器的标记生产与分支。
