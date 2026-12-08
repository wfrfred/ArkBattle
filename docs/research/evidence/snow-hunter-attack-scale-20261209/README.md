# 雪猎：特性倍率与替代攻击退款（2026-12-09）

当前版本固定原表子模块 9a71210244df6a1db918b9637a43418c4727a5fd。静态 native fallback，未执行实机、未确认 XLua 热修。配置投影、方法/地址选择与客户端指纹见本目录 JSON。

## 结论

- S2 的 MultiRangedAttack（PathID 9135489955668255858）实际同物件存在 UpdateAtkScaleFromSourceData（PathID -7517579271908662158）；普通攻击、ReloadAttack 与 S1 也绑定同机制。配置 source=1、key=atk_scale、default=1、overwrite=false，见 [实际配置](configuration.json)。
- UpdateAtkScaleFromSourceData.SetData #98236 0x1810aa377–0x1810aa3db 分派 _SetTrait；#98242 0x1810aa9d1–0x1810aaa7a 取 Character.traitBlackboard 的裸 atk_scale（当前1.2），#98238 组合威力，#98237 在施法开始经 AbstractBasicAttack.ApplyAtkScale（0x180f6dd69–0x180f6dda1）更新实际攻击倍率，而非普通弹匣消耗。#98239 后继段不逐枚累乘。S2 每弹目标倍率仍由 snhunt_2[atk_up] 另行选择。
- 原表另有 snhunt_t[atk_scale] 来源计算模板，读取精确同名 key/default=1。实际绑定 Buff 的黑板为空，固定资料中无同名数值写入；AtkScaleUp.Execute #100351 与 GetFpOrDefault 读取失败返回默认。静态证据支持特性倍率只计一次；不宣称已排除运行时额外键生成。T1 独立程序禁来源计算事件，不复用该倍率。
- S1 ReplacementSkillFixed 配置 recoverSpIfTargetDead=1、cancelIfSearchTargetFailed=0，实际 RangedAttack allowNoTarget=1。ReplacementSkill.OnCastFinish #75258 0x1809ee40e–0x1809ee47e 同时检查配置、TARGET_DEAD=3 与 CheckAtPreCastPhase；#64579 0x180604b91 检查 spellCnt==0。满足后另需非零返还值、有效宿主及当前 replacement 才返 SP。实际锁定对象丢失是否一定进入 TARGET_DEAD（还是重选/空施放）未闭合；不将普通取消或零输出一律退款。

## 复查

[native-selection.json](native-selection.json) 仅汇入定向调查得到的函数与独立连续段，保留原指令、相关调用标注、来源记录名及版本；仅省略数千项共享辅助地址的无关别名展开（保留目标地址和省略数量）。[type-selection.json](type-selection.json) 仅选择相关字段和方法 slot（不是完整类型 dump）。配置按文件、SerializedFile、PathID 复查；bundle 指纹列在各条。原表与缓存提取投影指纹见配置 sources，本轮原始缓存及脚本在用户工作区 .cache/native-research/2d-snhunt-*。

从工作区根、同版本本地客户端重取 native（game 为安装目录）：

```sh
tools=.agents/skills/arkbattle-native-research/scripts
uv run --locked "$tools/native.py" --game "$game" --out /tmp/snow-scale.json disasm 98236 98237 98238 98242 98239 93739 93837 100351 75258 64579
uv run --locked "$tools/native.py" --game "$game" --out /tmp/snow-scale-tail.json disasm-at 0x1810aaa18
uv run --locked "$tools/native.py" --game "$game" --out /tmp/snow-apply-scale.json disasm-at 0x180f6dd10
uv run --locked "$tools/native.py" --game "$game" --out /tmp/snow-get-bb.json disasm-at 0x182379f11
```

缓存提取配置可重跑 .cache/native-research/2d-snhunt-c-config.py；原始 Prefab 投影选择器由同目录 char/shared/types 脚本记录。完整调查和项目未决取舍见本地 2-D 报告与雪猎内容备忘。
