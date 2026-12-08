# jackie · 既有组件定位摘录

来源：原[内容备忘](../../../content/operators/guard/fighter/jackie.md)（`a68af5e5`）。保留该版本已经记录的组件、配置和值，不代表本次重新读取原始资产。

- S2 开始时中断当前普攻，持续期不进行普通攻击，以反击 Action 表达；技能的间隔乘区与有效攻速共同决定反击周期。每次成功闪避只尝试启动反击，仍受行动资格、目标及自身冷却限制，而非每次闪避必定造成一笔伤害；技能结束中断未结束的反击、撤销间隔贡献并清空恢复的普攻冷却。本机 `[uc]skills.9ad938.ab`（SHA-256 `7446dd7126fe46e427768c291da9e4e91ae21249d06002dd4d43370995e204a0`）的 S2 ActiveBuffAbility（PathID `5901166372944459110`）绑定 `switch_mode_restart_fsm`（模式1，结束恢复默认）；`char_347_jaksel.c327d0.ab`（SHA-256 `22bd334cdbc9725a676ee3043f08e6090293b9582660eae9206f8fa602ce1ab9`）的两种模式（PathID `-920449762870932425`／`-54262324981969865`）分别绑定普攻和 StrikeBack。开始／结束切换按 [Case 07](../../cases/07-action-timing-and-animation.md) 的模式时钟契约处理。
