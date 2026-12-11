# 辅助游击手 · 冻河的触发型效果

2026-12-11 · [Case 102](../../cases/102-tocka-trigger-effects.md)。固定镜像及当前 PC 静态配置、方法 fallback；非实机、非 XLua 动态观测。

| 材料 | 范围 |
| --- | --- |
| [tables.json](tables.json) | 角色 `char_4244_tocka`、三技能所有十档、所属分支唯一角色、两套范围、信赖和潜能。查 charEquip/equipDict/battle_equip 与角色 token 引用：无模组、无专属召唤物。记录固定镜像 commit 与输入 SHA。 |
| [prefabs.json](prefabs.json) | charpack 默认及 S3 模式、实际 T1/T2 绑定、skill 根及各目标选择器、projectile 实际逻辑及图形组件；留 CAB/pathId、PPtr、对象与 bundle 指纹。 |
| [holder.json](holder.json) | `tocka_*` 真实模板行、序号和节点 JSON：S1 事件5建盾与事件10吸收、S2 技能开启／切换和周期尝试，S3 转移与衰减，以及 T1/T2 回调。未使用的 mx 名称变体仅作参考，不当作上线模组证据。 |
| [animations.json](animations.json) | 默认角色战斗骨架前/背资源指针，Attack_Begin/Loop/End、Skill_1/2/3_Begin/Loop/End 等实际帧长和事件。是否使用由 Prefab 确认。 |
| [native.json](native.json) | 当前版本定向区分技能可用 vs 实际请求/启动与切换；有 DLL/metadata/工具指纹。关键节点及方法槽见 Case。 |
| 社区 | [冻河 rev 458377](https://prts.wiki/index.php?oldid=458377)；用于核对术语、技能排序、技能启动与转移等；S1 攻击力采样描述与当前 Holder 安装节点存在冲突，见 Case。 |

## 复查

1. 重新从 tables.json 所列五个输入选取角色 key、skills[].skillId 和 rangeId；查 charEquip 及 token，确认负例限于指定镜像。
2. 解码 prefabs.json 对象的实际资源，沿角色 Modes、Talent 和 skill selector 指针核验绑定；holder.json 的模板定位为同一 holder 的所列序号、对象及指纹。动画沿实际 mapper→component→asset→skeleton 链，非纯动画名字推定。
3. 当前客户端查 `CheckCharSkillAvailable.Execute` #102945 (0x181220a20)，虚调用 slot19（0x181220b8d→0x181220b9b）由 `BasicSkill.IsAvailable` #74685 / `CastSkill.IsAvailable` #74992 / `ToggleSkill.IsAvailable` #75311 实现。#74685 的 0x1809c8071 取 slot39 (`get_spEnough`)，0x1809c808a 查主人资格，0x1809c80cd→0x1809c80ef 查触发器。#74992 另查 usedUp、Ability.isReady(slot19) 和部分部署 Token。#102082 的检查后调用 `Character.RemoteTrigSkill`，#75314 的每次切换付费及 `OnToggleSkillStart` 则给出切换触发的实际业务事实。其他小段分别用于 ownerCanUseSkill、isReady 与具体切换。
4. 以下命令校验已登记的选择器和指纹（game 为本机备忘的游戏根，replay 不重取专用配置解码或证实热更）。

~~~sh
skill=.agents/skills/arkbattle-native-research/scripts
batch=docs/research/evidence/b6-skirmisher-20261211
out=.cache/research-batches/b6-skirmisher-work
python -B "$skill/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/replay.py" "$batch" --game "$game" --out "$out/replay"
~~~

[归档](archive.json) 的选择器已实际复查：12 个方法、5 个 Bundle、不可用 0。
