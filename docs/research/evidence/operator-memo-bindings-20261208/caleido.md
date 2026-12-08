# caleido 原有配置定位

来源：`a68af5e5:docs/content/operators/defender/primal-protector/caleido.md`。以下为该版本备忘中未独立归档的定位摘录，保留当时配置、来源身份及已确认语义；链接随迁移调整，未重新读取客户端、未补造指纹。

- 本机默认皮肤 `chararts/char_4169_caledo.ab`（SHA-256 `46c2c1b305d4ed67c775ca30e37332348a7e77f237315761b8a1b7a78f2bb836`）中两个战斗 Spine 3.8.99 TextAsset（PathID `2375969281245765792`、`3140099130928972194`）均为普通、S1、S2 Loop 46F，OnAttack 在 13F，S2 Begin 15F。S2 装配 `switch_mode_restart_fsm`；模式切换取消旧攻击并清攻击冷却，技能开始后等待 15F 才进入强化攻击，结束切回普通攻击。
