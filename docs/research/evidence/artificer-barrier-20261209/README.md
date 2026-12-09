# 接触屏障、竞争接替与补充计时

2026-12-09。整理凯瑟琳防护单元已完成的本地调查，未重新扫描客户端。D=已绑定配置，N=当前原生 fallback，I=推断；不含运行观测或 XLua 核对。原始 DLL／metadata 和资源指纹在各 JSON 内。只选用于本案的组件、模板和方法，不包括角色全表、动画或未绑定模板。

## 可复查结论

- **D/N/I：** 防护单元 `token_10041_cathy_catsld` 的 Aura (819533657348210079, validator 1078197648801758623) 安装 `catsld_t_1`，离开接触或能力卸载时移除；#95037、#95038、#95035 是进入／退出路径。父 DEFAULT 不分来源且无优先级键；#66610 同级按 UID、#66815 选胜并切换 enabled。父事件24（#66642）建立 core、timer 和 mark，每次候补胜出重新执行初始化，不保留被禁用来源的旧盾量；#66622 结束清理派生项。离开接触再进入也重新满盾。异名普通屏障不由该 DEFAULT 组相互排斥。
- **D/N：** `AssignHostAttributeToBB` #99274 取 BUFF_SOURCE，经 #78204 的 FetchHost 得到实际主人，采样当时 MAX_HP 并乘比例，不读取设备或受益者 HP。core 随后以普通 `BlockDamage` #100379 结算：事件10，无 damageType／applyWay 筛选；0x18116dcf7 查 CANCELLED、0x18116dd1f 查 isDamage、0x18116de37 检查 BLOCKED 许可、0x18116df99 取 min、0x18116e00f 更新动态额，足额取消、不足减量。FIXED 仍扣额度但不改入站量。这不是 EP、LOSS 或直接 HP Adjustment 的屏障。零额度移除 mark 而 core 继续存在。
- **D/N：** 父事件10没有金额、类型、命中、取消筛选，先结束旧 timer 再创建新 timer。#68246 (0x18073dccd 不可伤、0x18073dd08 失手、0x18073dd44 容器派发) 在取消后仍派发普通接收；#66909 (0x1806ec0d7、0x1806ec18f) 仅过滤结束或未启用项，#66673 检查事件程序。故进入普通接收的失败请求也重置，不以成功消费盾、实扣 HP 或 HIT SP 为条件。
- **D/N/I：** timer LIMITED1、interval=5、waitFirst=true，到时建独立 interval=1、waitFirst=true 的周期子项；首补约6秒（5+1，不追同帧）。#66613、#26697 解释首时钟，#66647 仅 enabled 推进。#102625 取实际主人是否有技能 buff；#99634、#66849、#66839 触发 enabled core。core 事件2重新采样主人实时最大 HP，增加恢复量并 clamp 到当次上限；没有证实在两次触发之间也主动缩减存量。S2 Aura 实际查 core（包括0）、以自己的 interval 强制触发，#99183/#99189 分别读写 active core 的比例，并在结束恢复；普通路径检查对应主人技能状态。此为单主人常规情境的互斥输出，不泛化至多同名主人（Aura key 不限来源）。[PRTS 凯瑟琳](https://prts.wiki/w/凯瑟琳) 与[防护单元](https://prts.wiki/w/爬行号·防护单元)是原调查交叉来源。
- **D/N：** 同一宿主关联 TokenCard 的主人可见状态与库存字段独立。实际 `charge_token[refresh]` 在主人出生用 RechargeToken(cnt,NORMAL,true)，#102381 → #78200 → #67615 按 min(cnt,maxDeckStackCnt) 覆盖库存；#67619 / #67618 写 hostIsAlive，#67598 据此隐牌。死亡模板（#102394）、撤退关联 Aura 的清理模板（#77924、#95224、#95227）均清理场上关联装置；这不证明立即清零未用库存。有限 DEFAULT 装置 Draw #67388 减库存并开冷却、#67620/#67621 管理在场数、#79717 不返费。所属牌和普通退出消费政策沿用 Case24，未推广到所有附属卡。

## 复查

从仓库根目录，以同一指纹的实际客户端复跑已登记的方法选择器：

```sh
skill=.agents/skills/arkbattle-native-research
game='/home/wfrfred/.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights'
uv run --locked --offline "$skill/scripts/replay.py" docs/research/evidence/artificer-barrier-20261209 --game "$game" --out .cache/native-research/artificer-barrier-replay
```

配置复取：`prefab.json` 记录具体 Bundle、序列化文件、PathID、MonoScript 指针、对象哈希；按原调查的本地 `.cache/native-research/3d-catherine/extract.py`（调用 skill `unity_assets.py` 与 [既有 prefab 解码器](../special-redeploy-failure-20261122/extract_prefab.py)）重取同 PathID。Holder 两份来源以 `holder.json` 的实际路径及指纹为准，按已登记 template key 及 event 选择。缓存脚本若已清理，可直接用相同解码器和上述选择器定位，不假定今日资源还是旧版。原始选择输出经收窄后保存，不将静态证据当作有效热更或实机观测。
