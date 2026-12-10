# 流明与 WAH 疗养师

2026-12-11，国服镜像与本机 Windows 普通静态程序。复查 [Case 88](../../cases/88-lumen-resistable-healing.md)，社区旁证为 [PRTS 流明](https://prts.wiki/w/流明) 和[可抵抗状态](https://prts.wiki/w/可抵抗状态)。未运行游戏或验证活跃 XLua。

- [原表](tables.json) 的 SHA-256 覆盖完整输入字节。按角色、技能和模组 ID、subProfessionId=healer 重取。含三技能全等级、双天赋、双方模组三阶段、五人分支各实装模组一级、2-3/3-3/3-4/x-4 及普通抵抗/净化的 Buff 数据。
- [Prefab](prefabs.json) 记录实际默认与模式 1 的根引用、触发器、技能、天赋与使用的逻辑弹道、WAH-X 一级程序及流明升级。WAH-Y 一级仅覆盖数据，各个部件在原表中给出。条目标明源包 SHA-256、CAB、PathID、原对象哈希和脚本 PPtr。
- [模板](holder.json) 是实际 Holder 对象抽出的事件和全部动作。#1118 取方向范围，#1119–1120 的 GE 与输出阶段校准描述文字；#1121–1123 管理可抵抗开始事件和流明全局冷却；#1124–1125 区域治疗，#1126–1128 蓄力，#1129 只给 Special；purify 的开始程序只执行清理可抵抗实例和表现。模板与特定附着的数据按 Prefab/表黑板覆盖。
- [默认皮肤动作](animation.json) 记录 animator、前后向 SkeletonDataAsset 的实际引用、所选骨架与 OnAttack 帧及解码器指纹；根绑定是否实际等待事件由 Prefab 确认。
- [窄方法](native.json) 保存指纹、枚举与选择分支。#76886 先调用 ContainsStatusResistableBuff，没有即排除；有则取 HP 比例作为排序键，与 `0x1871b7be0` 处的 float 1 比较 LT。#66859 逐实例读可抵抗字段 +0x1f5，无 enabled/flag/期限条件。#66644 先执行开始动作再写 +0x1f9 并向宿主通知，#68224 依 isStatusResistable 分派；#66935 排除已结束/停用的监听者及输入自己，复查输入 m_isFinished(+0x1fa)，发给有效其他监听者。#102540 实际读受者 HP 比例并按配置比较器执行。SHA-256 覆盖各摘录所标的整段机器码。本批限定常态时序，沿用现行项目 Tick/二维弹道政策。

在仓库根执行以下命令。game 指向与 [native.json](native.json) 指纹相符的游戏安装根目录，work 在批次目录外。配置按所记对象及解码字段重查，[archive.json](archive.json) 的原生选择器另由 replay 校验。

```sh
batch=docs/research/evidence/b4-therapist-20261211
work=/tmp/b4-lum-verify
scripts=.agents/skills/arkbattle-native-research/scripts
mkdir -p "$work"
sed -e 's@^ROOT = .*@ROOT = Path.cwd()@' -e "s@^BATCH = .*@BATCH = ROOT / '$batch'@" -e 's/flametail-prefabs.json/prefabs.json/' -e 's/flametail-holder.json/holder.json/' docs/research/evidence/pioneer-context-20261211/replay-flametail-config.py > "$work/check.py"
python -B "$work/check.py" --game "$game" --out "$work/components.json"
python -B "$scripts/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$scripts/replay.py" "$batch" --game "$game" --out "$work/replay"
```
