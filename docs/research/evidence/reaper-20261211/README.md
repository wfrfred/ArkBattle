# 隐德来希与心烛

2026-12-11。国服 Windows 安装静态资源和原生普通分支。范围包括普通战斗的三个技能、双天赋、REA-X/Y 和心烛。[Case 71](../../cases/71-reaper-heartcandle.md) · [PRTS 隐德来希](https://prts.wiki/w/隐德来希)

| 来源 | 实际选择及复核依据 |
| --- | --- |
| [固定原表投影](tables.json) | CN 镜像 9a71210244df6a1db918b9637a43418c4727a5fd。分文件哈希、char_4010_etlchi、skchr_etlchi_1/2/3 十阶、002/003 模组三阶、三项实际范围及 enemy_5601_entlec。 |
| [Prefab](prefabs.json) | charpack、技能、装备与 battle/enm_pfb_23 中相关根 GameObject 下的 80 个 MonoBehaviour，逐对象的层级、组件引用、脚本、实际字段、包／对象哈希。同名天赋组件按 pathId 配对。 |
| [Holder](holder.json) | 23 个实际相关动作模板。Holder PathID 6070581171229484677，保存源对象指纹、模板下标、事件、完整选中动作及嵌入实例。 |
| [动画](animation.json) | 默认 chararts 包的 mapper → 前后组件 → SkeletonDataAsset → TextAsset 和事件；两面 Attack 与 Skill_1 均 40F/12F，S3 A/B 均 40F/14F。 |
| [原生节选](native.json) | 当前 DLL 814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81、metadata b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084。指令仅选取决定结果的字段与方法调用，每段完整字节区间和 SHA-256 可重取。 |

`EnsureDmgOrHeal #101406` 在 0x1811b9a21..a92 取原值、源 atk、乘数、Max、回写。AssignDamageValueToBlackboard #99153 普通续段 0x1810e1edd：0x1810e1fb3 排除已取消，0x1810e200b 由 assignRealDelta 选择（本例 false），0x1810e2056 取 Modifier.value，0x1810e2081 按 assignValueWithoutCalculate（true）走 0x1810e210e，正数直接写黑板。NoSourceDamage 当前 0x1811641a5 正常无源计算，0x181164306 设置取消 mask，再检查 +0x31（isNotChangeableValue），0x181164351 取 flag 16、0x18116435e 写入，0x1811643f8 才调用 ApplyModifier。Y 的当前格范围见 #102901 普通续段 0x181212245 读 Ability.rangeId，接着敌方集合、有效性和 CheckOverlapInBox。格子计数既有[独立调查](../enemy-in-range-20261206/README.md)。

从仓库根目录，game 指向匹配上述指纹的安装目录。Prefab/Holder 检查会比较全部选中字段、对象 SHA 和来源包 SHA。动画可用 assets.py 按记录中的 CAB/PathID 重取；表按记录的各相对路径和主键重新选取。未运行客户端或验证外观、XLua。

```sh
batch=docs/research/evidence/reaper-20261211
work=.cache/research-batches/reaper-work
mkdir -p "$work"
sed -e 's@^ROOT = .*@ROOT = Path.cwd()@' -e "s@^BATCH = .*@BATCH = ROOT / '$batch'@" -e 's/flametail-prefabs.json/prefabs.json/' -e 's/flametail-holder.json/holder.json/' docs/research/evidence/pioneer-context-20261211/replay-flametail-config.py > "$work/verify.py"
python -B "$work/verify.py" --game "$game" --out "$work/verified.json"
skill=.agents/skills/arkbattle-native-research/scripts
python -B "$skill/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/replay.py" "$batch" --game "$game" --out "$work/replay"
```
