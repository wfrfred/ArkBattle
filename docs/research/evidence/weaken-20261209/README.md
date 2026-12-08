# 虚弱（Weaken）：统一攻击力减益覆盖组

2026-12-09。仅核实标准虚弱的接收者覆盖组、属性乘区及相关来源绑定；未执行客户端、未验证有效 XLua／玩法特化，也不复刻游戏资源。结论见 [Case 01](../../cases/01-buff-installation-and-parent-scope.md)。

## 配置与原生机制交叉证据

[选中字段](selected.json)保留实际安装的三个 Bundle 的 SHA-256、SerializedFile／PathID、对象指纹及字段路径；仓库固定第三方镜像提交 `9a71210244df6a1db918b9637a43418c4727a5fd` 的 buff、skill、battle_equip 表字节指纹单独记录，不将镜像声明为本机原表。实际配置均按所指对象选取，无完整资源拷贝。

| 镜像 BuffDB key | overrideKey | 共同定义 |
| --- | --- | --- |
| `attr_down[atk]` | null（回退 buffKey） | DEFAULT，disableOverride=false，independentCharacterSource=false，priority=-1，priorityBBKeys=[atk] |
| `attr_down[atk][inf]` | `attr_down[atk]` | 同上，且 buffKey 本身亦为 `attr_down[atk]` |

区别是有限／无限期限；共同属性 descriptor 为 ATK / FINAL_SCALER / loadFromBlackboard=true / fetchBaseValueFromSourceEntity=false，且使用空行为模板。Case 01 §9.2 的 GetOverrideKey 与 Reset 普通分支意味着在同一个接收者上二者使用同一实际覆盖键，不受来源、角色牌或期限划分。§8.3 的 DEFAULT 队列按优先级选择首个未结束者，保留候补；同优先级按 UID 升序；§8.1 的属性 operand 转换将负数 atk 变为 1+atk。既有属性最终求值将 finalScaler 乘在合并后的属性值上，而非本笔伤害上。

旧版 [auto-priority 完整方法摘录](../unit-audit-20261110/control-terrain/infection-priority.json) 中 `get_isAutoPriority #31509` 以负 priority 标记自动选择；`_CalculatePriority #66243` 非空 priorityBBKeys 分支在 0x1806d8dfd 读黑板（缺值为 0），0x1806d8e1e 取绝对值，0x1806d8e2c 累加，0x1806d8d55–d94 乘 1000 并 RoundToInt。因此标准负 atk 的实际配置以降攻幅度排序；极接近的比例可能量化为相同整数优先级，不把模型中的精确实数比较声明为原生位级行为。普通组的现有证据足以判断竞争契约，本次不再反编译。社区 [PRTS 术语释义](https://prts.wiki/w/术语释义) 亦将虚弱归为同名取最高的攻击力最终乘算（2026-12-09 查阅）。

## 实际来源

| 来源 | 当前静态绑定 |
| --- | --- |
| 锡人 S1（炼金单元） | 技能 Prefab 的 `_activeBuffs` 安装 `tinman_s_1[creator]`；Holder 5855 的 event0 创建派生 `tinman_s_1[dot]`；5856 的 event0 再创建 DB 别名 `attr_down[atk][inf]`，随父结束。实际技能满级黑板 atk=-0.30。接触及弹道行为沿用[既有内容记录](../../../content/operators/specialist/alchemist/tin-man.md)。 |
| 初雪 UMD-X（削弱者普通攻击附加） | 三阶 `slbell_equip_1_{1,2,3}_p1` 的 `_buffs` 均安装 `slbell_e_002_tr`，使用 `output_attr_down[atk]`；Holder 6998 event11 对 MODIFIER_TARGET 执行 CreateBuffById(`attr_down[atk]`)，不绑定父结束。每阶 trait atk=-0.10、duration=2。 |
| 凋亡元素爆发（非干员技能直接附加） | Holder 1168 `ep_break_dark[ratio_atk]` 的 event0／2 皆创建随父结束的 DB `attr_down[atk]`，上游与动态降幅更新已归档于 [EP 恢复时钟](../ep-recovery-clock-20261205/README.md)。 |
| 慕斯 S1（普通降攻反例） | `skchr_frncat_1` 的 `_additiveActiveBuffs` 直接定义 `frncat_s_1[debuff]`，loadFromDB=0、overrideKey 空、DEFAULT、independentCharacterSource=1；属性枚举为 ATK(1)、MULTIPLIER(1)，非 FINAL_SCALER。技能满级独有黑板 atk=-0.40，duration=5。 |

由上，同名标准虚弱在技能、模组和元素爆发来源之间共享竞争组；弱者生命周期独立，不是叠乘或按来源叠加。普通慕斯降攻即使目标相同也不进此组：其独立覆盖键、角色牌分区和普通乘数与虚弱的最终乘区分别生效，不得把所有减攻泛称虚弱。项目可据此采用标准效果定义，沿用既有 DEFAULT 生命周期及项目约定的比例比较；不限于本表已验证内容。未穷举所有特殊内容、免疫、命中丢失或其他玩法修改，也没有验证未被实际配置选择的模板。

## 复跑

从仓库根目录，`game` 指向同指纹安装根；使用仓库固定镜像，输出到临时目录：

```sh
python -B docs/research/evidence/weaken-20261209/extract.py \
  --game "$game" --out /tmp/arkbattle-weaken-selected.json
```

比较输出中的来源及对象指纹、选择的绑定和 descriptor 字段；脚本复用[已归档类型树解码器](../targeting-pipeline-20261109/content/extract_content.py)。原生普通组及属性计算复查沿用 Case 01 的既有批次，不以旧地址冒充当前版本。
