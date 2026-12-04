# 寒冻普通免疫和独立异常抗性：原生分支复核

日期：2026-12-04。当前安装客户端原生 C# fallback，**未运行游戏、未核实活跃 XLua**。本批仅补足 [原 Holder 证据](../cold-freeze-immunity-20261204/README.md) 的战术歧义，并核对独立异常抗性。二进制完整来源、工具版本、方法元数据、精选字段及常量见 [native-selection.json](native-selection.json)；指令摘录由 native.py/Capstone 5.0.7 当前方法和 branch VA 解码，补充两条短控制流后继分支用 objdump -d -M intel --no-show-raw-insn 解码，省略大型共享地址别名名单，未修改指令。DLL SHA256 814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81；metadata SHA256 b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084。

## 寒冻节点

- [CheckAbnormalFlag.Execute #102487](Execute-102487.asm) 0x1811f4251 调用 [Attributes.GetAbnormalFlag #65747](GetAbnormalFlag-65747.asm)，0x180683722–742 读普通 flag 及 immune 计数；组合另查位图。 [CheckAbnormalImmune.Execute #102493](Execute-102493.asm) 0x1811f4747 调用 [GetAbnormalImmune #65748](GetAbnormalImmune-65748.asm)。
- [CheckContainsBuff](Execute-102602.asm) 放大 [主逻辑](block-0x18120adf6.asm)、[Internal](block-0x18120afc0.asm) 和 [Entity](block-0x180735170.asm)，通往 [BuffContainer.ContainsBuff #66855](ContainsBuff-66855.asm)，对应无指定来源分支 0x1806d7b11–41 检查 key 和 isEnabled。
- [CheckTriggerableBuffsByKeys.Execute #99646](Execute-99646.asm) 经 [Entity](block-0x180734850.asm) 到 [容器](block-0x1806d5ab0.asm)，0x1806d5bfb–c41 检查指定 key、排除自己、未结束/停用，读取 triggerable [getter](block-0x1806d0be0.asm)。不是查询有效 COLD 或有效 FROZEN。
- 结合旧批完整 c2e_cold Holder 24/30/32 事件，已有自身 Freeze Holder 时 FROZEN 无效的分支不新建攻速派生。冻结后再加免疫与先有冻结免疫再升级，原攻速派生是否仍存在不能只用当前 flag 决定。e2c Cold 的原生本体属性与普通 COLD Immune 查询彼此独立。

- e2c_cold 的普通 FROZEN Immune 条件失败会跳开升级。若仅 FROZEN Anti 拒收 e2c_freeze，[CreateBuffById.Execute #99564](Execute-99564.asm) 的[展开](block-0x1810f4ae3.asm) 0x1810f4bb7 调用 [Entity.AddBuffById](block-0x180732270.asm)（该入口转入 AddBuff），0x1810f4bf4–bfa 对 _failIfNotAdded=false（当前字段 +0x1f）直接返回 true，不检查返回 Buff。只有该参数为 true 才进入 [0x1810f4c13](block-0x1810f4c13.asm) 的空值/finished 检查。[IfElse.Execute](Execute-102826.asm) 调用 [RunActions](block-0x181299800.asm)，其[继续分支](block-0x1812998af.asm) 0x181299966–96e 将节点返回 bool 带入下一节点。所以该模板仍执行后继 FinishBuffsById(e2c_cold)；此结论限定于正常目标、有效 key、无 FROZEN Immune、普通 Anti 拒收情形，不声称所有 AddBuffById 错误都会走这一路径。Core 前置 admission 保旧不是等价。
- c2e_cold 两个有限期 raw 父各触发一次并建立自己的无限期派生 Holder；[Case 1 派生作用域](../../cases/01-buff-installation-and-parent-scope.md) 已核实 _finishDerivedBuffIfParentFinish=false 并不免除活父结束后的派生清理。Cold Anti 清父后终止其 Holder，Frozen Anti 可清 Holder 但不把 raw Cold 父当成 raw FROZEN；直接 c2e_freeze[double_cold] 不依赖 Cold 父。

## 抗性消费者

[Buff._PreprocessDeltaTime #66776](_PreprocessDeltaTime-66776.asm) 的冷分支展开在 [0x1806cd9f7](block-0x1806cd9f7.asm)。0x1806cda06 检查 m_isStatusResistable（Buff +0x1f5）；da17 查询 [Buff._GetAbnormalResistanceForThisBuff #66777](_GetAbnormalResistanceForThisBuff-66777.asm)，da5e 查询 [Entity.oneMinusStatusResistance](get_oneMinusStatusResistance-68009.asm)，da7e–8c 计算剩余比例乘积，dab2 与 0.001 取 Max，db37 以输入 delta 除结果。常量 0x1871b7e0c 的原始字节为 6f12833a（float32 ≈0.001）。后续 EP 恢复速度及减速是独立分支。

[专属抗性查询展开](block-0x1806cbae3.asm)：baed 取得自身 raw abnormalFlagMask（getter [0x1806cf720](block-0x1806cf720.asm)，Buff+0x228）；空 mask [返回 0](block-0x1806cbc3d.asm)，每个 set bit 调用 [Entity](block-0x1807370f0.asm) → [Attributes.GetAbnormalResistance #65755](GetAbnormalResistance-65755.asm)，初值0、cbc0f GreaterThan 选最大值。Attributes 在 0x180683a32 调用 [Buff.GetAbnormalResistance](block-0x1806c13c0.asm)，a58 Addition 累计，按 flag 缓存；Buff 对 isEnabled 提供者返回指定值 × stackCnt（0x1806c1433–148e），停用返回0。故专属抗性使用 raw flag、同 flag 来源加和、多 flag 取最大；即使该 raw flag 当前被 Immune 抑制也参与，如果整个 Buff 不可抵抗则跳过两个抗性乘区。

## 配置证人：“新绿” SFR17

- [固定原表投影](tenaci-table.json)：revision 17759cc8cdf37388414145d16262a3a06f3ab25e，enemy_8020_tenaci，StatusResist.duration=15，abnormal_resistance=0.3，max_stack_cnt=4。
- [实际 Prefab](tenaci-prefab.json)：enm_pfb_35.954256.ab，CAB-c33d9b6cb48df27fbe07e085005f2c6a，GameObject 5277443124224592755 → Talents → StatusResist → PassiveBuffAbility −189592869700891789，挂 enemy_tenaci_abnormal_listener。选择范围附对象引用和关联黑板能力，不保存渲染资产。
- [实际 Holder](tenaci-holder.json)：buff_template_holder.53b453.ab，CAB-7983df61b3ae63c96fb4e076fc3d80af，PathID 6070581171229484677，完整模板 1227/1228。listener event 36（固定原表为 ON_OTHER_BUFF_START）按 COLD、FROZEN、STUNNED、FEARED、ATTRACTED、PALSY 分开检查入站 MAIN_BUFF，派生各自 STACK 抵抗，达到 max_stack_cnt 后附着与抵抗结束生命周期相连的普通免疫。抵抗父项调用 UpdateAbnormalResistanceModifier，当前原生 [#99696](Execute-99696.asm) 0x181104b4b 读 flag、b92 读比例、ba4 调用 TryUpdateAbnormalResistance；metadata literal 的 usage 及表项见 native-selection.json，分别为 abnormal_flag 和 abnormal_resistance。具体首次/阈值层叠同帧调度未穷尽。

本批与 Case 19 的项目差异结论分开：不能仅将普通 Immune 翻译为整件 EnableRestriction；普通/专属抗性必须在同一乘积上保底，而不是为两个倒数各自保底后相乘。

## 复查

从仓库根目录运行，game 指向本批记录输入：

    skill=.agents/skills/arkbattle-native-research
    export UV_CACHE_DIR="$PWD/.cache/uv"
    uv run --offline --locked "$skill/scripts/replay.py" docs/research/evidence/cold-state-resistance-20261204 --game "$game" --out /tmp/cold-state-resistance-replay
    python -B docs/research/evidence/cold-state-resistance-20261204/extract.py --game "$game" --out /tmp/cold-state-resistance-config-replay

复跑脚本对照归档输入指纹获取相同选中配置，输出到独立目录。原始配置复查沿用既有技能 UnityFS、类型树解码器，不要求安装游戏以外额外资源。专属抗性下限可另用 native.py read 0x1871b7e0c --format '<f'；方法及 branch 指令 selector 由 archive.py 登记。literal 使用的 PE 地址为 0x188d8f180/0x188d8f620，各读 8 字节 little-endian usage；用 (值 & 0x1fffffff) >> 1 解 metadata string literal index，再用头部表0（length, dataOffset）与表1数据拼取文字。
