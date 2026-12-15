# 猎手（Hunter）

## 分支特性与一级模组

- 基础（已实现）：普通射击消费常驻弹匣中的一发，按 1.2 ATK 倍率伤害地空目标；弹匣上限精 0／1／2 为 4／6／8，入场满弹。无目标且未满或库存为空时以装填轮恢复库存，射击与装填互斥。依据 `char_4104_coldst` 等原表分阶段 `value/atk_scale`、[雪猎](snow-hunter.md) 实际 HunterBulletTrigger 与 ReloadAnimatedAbility。
- HUN-X（已实现）：当前为空弹时，一次合法装填增加两发，非空仍只加一发，均不超过容量（`uniequip_002_coldst`、`uniequip_002_snhunt.extra_add=1`）。
- HUN-Y（待支持）：莱伊 `uniequip_003_ray.atk_scale=1.33` 提高攻击能力侧特性倍率，容量不变。现有攻击倍率参数可表达普通射击数值，具体技能与独立额外输出是否读该倍率要核对能力绑定，不能将其挂为全局 ATK 增益；见 [Case 27](../../../../research/cases/27-attack-additions-and-damage-events.md) 雪猎倍率补核。

## 共享程序与边界

- [magazine.ts](../../../../../packages/battle/src/content/operators/sniper/hunter/magazine.ts)：`createMagazine` 以持久装填 Action 保存库存、射击会话及装填后射击窗口，提供选择、消费及状态操作；不是技能 AMMO。当前固定 48 Tick 装填、不随攻速缩放、到期提交、不发攻击释放通知或攻回 SP，取消未提交装填不加弹；固定末端提交、不中途追读进度及不发普通释放通知为当前项目处理；雪猎原生中途结束条件、装填攻回通知和具体提交相位尚未闭合，其他角色配置仍需核实。
- [targeting.ts](../../../../../packages/battle/src/content/operators/sniper/hunter/targeting.ts) 的 `targets` 按仇恨取地空单目标；[attack.ts](../../../../../packages/battle/src/content/operators/sniper/hunter/attack.ts) 的 `slot`、`shooting` 组合射击资格、会话与时序，普通和替代型攻击共用行动机会，实际释放后扣弹；`launcher` 供实际绑定物理单目标弹道的攻击选用，倍率可随命中目标求值。
- 特殊技能是否消耗常驻弹、使用能力倍率或其他装填模式由实际能力决定；装填后的 ReloadAttack 是射击形态，不是装填。详见[倍率与退款补证](../../../../research/evidence/snow-hunter-attack-scale-20261209/README.md)。

## 已接入干员

- [雪猎](snow-hunter.md)（X）。

## 分支验收

- [L3 · hunter.test.js](../../../../../packages/battle/test/content/operators/sniper/hunter/hunter.test.js)：真实互斥装填、容量、固定周期与不产生攻回，X 空弹双装及非空单装。
