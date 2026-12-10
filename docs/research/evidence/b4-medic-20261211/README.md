# 华法琳与医师 PHY 模组

[Case 83](../../cases/83-warfarin-healing-and-blood-sample.md) 记录 2026-12-11 的普通战斗调查。角色/模组原表与 [PRTS 华法琳](https://prts.wiki/w/华法琳) 交叉核对。恰半血的实际比较、普通治疗动作绑定及 HP 比例取自以下静态证据，未运行游戏或检查运行时热替换。

- [tables.json](tables.json) 记录国服镜像版本、五张表的原字节 SHA-256、actor/两技能全部等级/唯一模组三阶、该分支完整成员和全部战斗装备一级 parts。可从各原表按对象 ID 或 `subProfessionId=physician` 重新筛查，原始范围格为 3-1、3-3。
- [prefabs.json](prefabs.json) 记录角色 Mode→Heal 与 Trigger、BldskTalent_1 自己/随机两份 SP 的实际 Buff、两个技能及每件医师装备一级 part1；另保留华法琳 X2、X3 的输入组件。角色/装备/技能原对象列出 CAB、PathID、对象 SHA-256 及脚本引用。
- [holder.json](holder.json) 记录八个实际程序。#75 的治疗读 BUFF_OWNER；#265 是非强制 SP；#553 是按最大 HP 的可致死 PURE 流失。#6953、#6954 及 Touch、录武官专用程序分别给出 LE、LOWLAND、LT。凯尔希的模式限定双目标另列。
- [animation.json](animation.json) 登记默认角色模型前后两个 SkeletonDataAsset 到骨架的绑定、动画 Mapper 和实际 Attack 事件、时长，及模型包、解码器和骨架载荷的哈希。
- [native.json](native.json) 登记五个当前方法的关键指令，所列区间 SHA-256 覆盖原区间全部字节。#76536 在排等号关走 0x180a32c96→0x180a32cce。#96380 于 0x181012612 检查死亡原因，0x18101267f 验证对象，范围通过后才调用 #96379；后者先处理阶级黑板，0x181012233 给自己，0x1810122d2 查候选，移除 owner，列表非空才经随机实现给第二名。#101053 及 #100320 的实际配置均为 getMaxHpFromTarget=false，分支分别在 0x1811a1342 和 0x18115dcc5 选择已解析的治疗/流失目标，故两名受者的基数各自独立。#100320 最后分流有效来源和无来源。

在仓库根目录设置 `game` 为本次同指纹的 Windows 游戏目录，按以下命令逐对象重解与重放。[归档清单](archive.json)

```sh
batch=docs/research/evidence/b4-medic-20261211
work=/tmp/warfarin-verify
scripts=.agents/skills/arkbattle-native-research/scripts
mkdir -p "$work"
sed -e 's@^ROOT = .*@ROOT = Path.cwd()@' -e "s@^BATCH = .*@BATCH = ROOT / '$batch'@" -e 's/flametail-prefabs.json/prefabs.json/' -e 's/flametail-holder.json/holder.json/' docs/research/evidence/pioneer-context-20261211/replay-flametail-config.py > "$work/check.py"
python -B "$work/check.py" --game "$game" --out "$work/components.json"
python -B "$scripts/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$scripts/replay.py" "$batch" --game "$game" --out "$work/replay"
```
