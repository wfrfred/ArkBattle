# Buff 选择性清理与同主体形态恢复（2026-12-09）

利用同日 3-D 风丸调研既有输出复核通用机制，不重新扫描客户端或保留全量角色配置。静态普通分支，未运行游戏及验证 XLua。当前 DLL SHA256 `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`、metadata `b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`。原表镜像 `9a71210244df6a1db918b9637a43418c4727a5fd`；镜像与安装资源分别标识，不假定同次发布。

## 证据与范围

- [configuration.json](configuration.json)：风丸实际特性、形态过渡开始／结束、替身持续 Buff 的选中绑定，三份相关模板事件。保留具体资源 SHA256、组件 PathID、模板 index 和缓存指纹，只作为通用 HP 归零前竞争、清理白名单及同对象模式切换的实际证人。未归档技能、模组、普通攻击、表现资源、个体数值。
- [native-selection.json](native-selection.json)：选中方法及决定行为的 PE 段，保留原始指令记录、字节 SHA256、输入指纹及来源记录名。普通免死 #66949/#101460、HP #68162/#68220、节点执行门禁 #104171/#104170/#98441、清理 #99672/#66878、恢复 #103553/#78327/#66148、切换 #99998/#79946/#79947/#79948、派生结束 #99510、触发 #103248、特殊恢复 #101053，以及 SP 清除 #103321。片段的完整解码不等于该方法全部尾段或整个动态调用图。

核心分支：

1. `ClearWithWhiteList #66878` 参数为名单和 alsoRemoveDurableBuff。0x1806d6037 在不清除耐久时进入预遍历，0x1806d614d–619f 获取 buff key，检查名单及 +0x1f0 耐久标记，将未入名单的耐久 Buff key 加入保留集合；0x1806d63ad–63c6 再取得当前 key 并按集合结果决定是否执行 0x1806d6454 _FinishBuff。不是仅按 overrideKey 或实例 UID 筛选。保留者的 overrideKey、UID 分别进入后续保留集合。0x1806d672e RemoveModifier 见清理后续。这是有白名单入口，不能据此声称无白名单 Clear 的所有分支相同。旧版字段映射另见 [Buff metadata](../buff-group-expiry-20261111/expiry/native/metadata.json)，+0x1f0 对应 m_isDurableBuff；两版输入各自标记。
2. `ConsumeTrySetHpZeroModifier #101460` 在 0x1811b1766–17ef 判断归零请求未被取消且已有不死政策；0x1811b1812 保留 delta，1837 写保留值，1859 取消归零请求。后续节点默认执行条件需前节点成功：#104171 0x181299941 和 0x181299966，#104170 0x181298ddd–e09、#98441 0x18109546b。#68162 归零前派发后读本次保留量，再以当前不死资格处理 HP 下限；普通实损由 #68220 提交前后 HP／额外生命差额确定。不死不等于免受本笔伤害。
3. `ClearCharacterSp #103321` 0x18125adfb 取当前 SP、0x18125ae54 构造负值 SP 变化、0x18125aed9 执行 ApplyModifier、0x18125af07 调用 ResetSpTimer。清量与重置自然回复进度是独立步骤。
4. `OnRallyPointLikeReborn #78327` 的普通后继 0x180abed63–0x180abee13：通知所属 tile、调用 #66148，后者 0x180662be4 先去除全局 Buff 后重新附着，之后派发事件 0x1c、重新启用主碰撞并生成 Deck Buff；并非重新部署。#79946 0x180b497dc/49814 切换已有 mode，分离／附着相应能力，不创建新主体。没有由这些路径推断所有临时 Aura 都重新应用，或重置全部资源。

机制解释统一维护于 [Case01](../../cases/01-buff-installation-and-parent-scope.md) 和 [Case11](../../cases/11-damage-apply-and-hp-application.md)。

## 复查

同版客户端和仓库根运行（game 替换本机客户端目录）：

```sh
tools=.agents/skills/arkbattle-native-research/scripts
uv run --locked "$tools/native.py" --game "$game" --out /tmp/buff-audit.json disasm 66878 99672 68162 68220 66949 101460 104171 98441 78327 66148 79946 79947 79948 99998 99510 103248 103553 101053 103321
uv run --locked "$tools/native.py" --game "$game" --out /tmp/buff-check-execute.json disasm-at 0x181298d70
uv run --locked "$tools/replay.py" docs/research/evidence/core-buff-audit-20261209 --game "$game" --out /tmp/core-buff-replay
```

原配置缓存由 `.cache/native-research/3d-kazemaru-prefabs.py`、`3d-kazemaru-templates.py` 生成；按 configuration 中 bundle、PathID、templateIndex 选择上述相关字段和事件。缓存投影使用原 JSON，不含新的客户端执行结论。由 archive.py 生成选择器清单；复查时不得套用旧版方法索引。
