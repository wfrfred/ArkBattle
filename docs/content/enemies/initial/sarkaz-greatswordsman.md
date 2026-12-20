# 萨卡兹大剑手、萨卡兹大剑组长

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/initial/sarkaz-greatswordsman/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/initial/sarkaz-greatswordsman/unit.ts)支持 `enemy_1010_demon`、`enemy_1010_demon_2` 的同名地面步行配置。

## 关键机制与依据

两型均保留精英阶级与 `sarkaz` 标签。基础型支持数据库等级 0、1，组长支持等级 0。

[攻击程序](../../../../packages/battle/src/content/enemies/initial/sarkaz-greatswordsman/action.ts)按[阻挡关系身份](../../../architecture/blocking.md#状态与关系身份)识别接战。新关系建立后若能立即起手，使用 45 帧的 Attack，在第 27 帧命中。续击或接战时尚在冷却的延后起手使用 33 帧的 Attack_NoPre，在第 15 帧命中。两种动作均为单目标物理近战，基础周期 60 Tick，缩放上限 1。[原生绑定与取舍](../../../research/cases/07-action-timing-and-animation.md#萨卡兹大剑手的接战首击) · [持续受阻与冷却中重新接战验收](../../../../packages/battle/test/content/enemies/initial/sarkaz-greatswordsman.test.js)

## 卫戍协议入口

组长既是权重 10 的特殊敌候选，也出现在 `enemy_1072_dlancer` 的精英随队槽位。基础型可随组长、`enemy_1320_wdrrl_2` 或 `enemy_1425_lrcmra_2` 出现。
