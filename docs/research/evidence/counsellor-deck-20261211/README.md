# 策士：手牌目标资格与重叠式投放

2026-12-11；补充 [Case 24](../../cases/24-deployment-cost-and-supply.md) 的当前配置及少量当前静态分支。不是实战执行或热更新观察。

## 配置与可复查输入

`config.json`：`extract.py` 读取固定子模块表与当前客户端实际技能/模组/charpack/token/projectile Bundle，保存源文件指纹、选中的键、SerializedFile + PathID、对象哈希、启用状态及解码字段。仅调研策士及对照 CSR-X，未纳入全部 Card 行为。原表版本见 provenance。配置与旧版原生结论分别记录。

- CSR-X 的首部署左端减费有独立 `svash2_e_002[tr]`（模组启用组件 538571912199329271），与松桐同一级特性。节点 `CheckBuildCnt LE 1`、FROM_LEFT、角色职业、三项排除均为 true，减价 `UNTIL_NEXT_SPAWN`；CSR-Y 在本原表尚无实际装备。
- S1/S2 减费的近邻列表、S2 左侧登记、S3 交换节点均设 `excludeNotInHand=false`、`excludeNotShowInCardList=true`、`excludeHiddenByCardState=false`。与 X 的区别是明确的配置差异，不等同于所有登记 Card 均可参与这些效果。角色与 Token 具有不同职业筛选资格。
- 三个风雪之眼 Controller（同一 `pkgrps/btl_pfb_tokens_4.636c11.ab` 的 CAB-425a845ff37dbe17e203e6b341c4f664 内）ID 分别 380476325898339838、-7064233017188295085、5749026307021591723；DEFAULT、无限，零部署位。S3 controller 的 `_buildCondition.isTryingOverlapCharacater=1`、`OverlapCharacterCondition` 要求目标不是拥有者且没有 `svash2_s_3[target_bird_onuse]`，`_updateCardStateAfterOverlapLikeSpawn=0`。此为指向已在场单位的投放，而非放置普通召唤物；实际完整 Card.Draw／费用路径经[独立复核](../counsellor-audit-20261211/README.md)证实，普通余额门槛仍按牌价、净耗0，不是实际先扣再返。
- S3 `svash2_s_3[bird_on_target]` ：`Svash2EmitProjectileFixedDirection` 使用 BUFF_SOURCE 作伤害源、BUFF_OWNER 做起点，说明协同作用者和实际伤害来源可分离。现有技能及独立弹道模型应保留这一事实。
- S2 原生 Card 派生及叠层消费沿用 [上一批](../deployment-entry-20261101/README.md#凛御银灰-s2-的两次攻击)；当前配置 `svash2_s_2[build]` 的输出是 AOEDamage，`PHYSICAL`、`MELEE`、`NORMAL` 且 `_isNoSourceDamage=true`，来源 ATK 采样与请求实际来源不是一回事。
- `animations.json` 为 chararts 的映射和 skeleton 动画事件，实际普通三招以 one-shot hook 绑定 Attack_A/B/C（15/17/16 帧出手；各36帧），第一轮前段 Attack_Begin 4帧。技能资源与实际能力的绑定不能仅凭名称推理。

## 当前静态选择、换费路径

- `Svash2DeckAuraBehaviour._IsCardValid` 97486，当前 DLL `0x181079220`：普通分支调用 Card.get_isShowInCardList（`0x1810792cf`），false 拒绝，再取所属 side 的 Deck 与卡序、Token Card Index（`0x1810793bb`），交配置比较器。故持续 Aura 的可见成员资格与可部署仍然是两个概念。
- `Svash2LRCardPositionSwap.Execute` 99916 调 `_SwapCardByCount`，当前 `0x18111a0b0`：`GenerateCostDic`（`0x18111a22a`），建立 DeckRawCostOverrideData（`0x18111a264`），`Deck.AddRawCostOverrider`（`0x18111a2c0`），后给选中 Card 登记后继；这是当前静态普通路径仍使用基础费用覆写的直接证据。旧版 [换费与解除](../card-sort-retention-20261123/README.md)、[涨费上限和取整](../redeploy-cost-cap-20261122/README.md) 给出费用管线。PRTS 文本如今倾向描述差值作实时增减，该描述与已核客户端普通静态调用不完全一致，不能用社区术语覆盖实际算价；当前热更和特殊例外非本轮覆盖。无需把交换实现为交换完整 Card 数据。
- 文件 `native-methods.json`、`native-tails.json`、`native-swap-tail.json`、`native-swap-helper.json`、`native-call-names.json` 保留本次已读路径锚点及当前版本指纹。不是全部派生或热更路径。

## 社区交叉依据

查阅日期 2026-12-11：[待部署区](https://prts.wiki/w/待部署区)、[凛御银灰](https://prts.wiki/w/凛御银灰)、[风雪之眼](https://prts.wiki/w/风雪之眼)。前者区分初始化排序与运行态规则，后两者说明 S3 协同标记的首个角色、标记丢失的补授、独立索敌/位置及手动重叠投放后全额返费；对比真实 Controller，不以描述推导 Host 是独立战斗实体。

## 复跑

从仓库根：
```sh
python docs/research/evidence/counsellor-deck-20261211/extract.py --game "$game" --out /tmp/counsellor-config.json
python docs/research/evidence/counsellor-deck-20261211/extract_animation.py char_1045_svash2 /tmp/counsellor-animation.json
```

后者使用本机 AUE Spine 解析器（记录指纹），仅读取时序及映射，不保存骨骼或图像。静态方法复查用 native-research Skill 的 `native.py --game "$game" --out ... disasm 97486 99916`，片段使用 `disasm-at 0x1810792b7 --max-bytes 0x190`、`0x1811197e4 --max-bytes 0x120`、`0x18111984e --max-bytes 0xc0` 与 `0x18111a0b0 --max-bytes 0x700`。当前文件指纹与历史批次不同，不能将旧 index 套用到新 DLL。
