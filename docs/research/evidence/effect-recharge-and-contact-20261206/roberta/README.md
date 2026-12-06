# 造型仪光环接触与来源状态

2026-12-06 核对本机 2026-11-24 安装的 PC 客户端，版本以 DLL、metadata 和资源 SHA-256 为准。本批为静态原生 fallback 与实际资源的选择摘录，不是运行战斗、XLua 热修复分派或 Unity 碰撞器回调时序复测。

- `config.json`：`btl_pfb_tokens_0.d11d90.ab` 的实际两档 AuraAbility 都配置退出移除、Detach 移除、非每目标仅一次。实际 validator 为 TargetRootTileValidator。两份 Holder 的护盾与防御模板一致。
- `native.json`：`DealTargetTouched #95034` 调用 AddBuffsToIdList 后返回 true；`_DoTargetCheckAndEnter #95037` 据此登记目标，接触成功并不检查 Buff 安装成功。`TargetEnterExitHandler.OnRealEnter #95066` 仅在进入返回 false 时登记 invalidTarget，`OnTick #95065` 仅重新检查这一集合，不因已有效接触上的独立 Buff 结束或拒绝而重装。
- `DealTargetLeft #95035` 移除记录的接收实例；`_DoTargetExit #95038` 移除 map。`DoDetach #95030` 依配置移除记录、清空 map/hashset；`DoAttach #95029` 重新启用碰撞器并初始化接触 handler。所以接触结束后的再次有效进入可以重新尝试施加，而不是按每帧差集修补接收 Buff。
- `robrta_mach_t` 护盾的计数在来源造型仪，最后一层消耗后该目标护盾结束；新施加时来源无 count_1 则立即结束自身。独立 `[def]` Buff 不以护盾耗尽为结束条件。
- `Ability.DoDetach #64495` 还移除 passiveBuffUids；本例 passive 包含 `robrta_mach_withdraw`，其结束模板是强制死亡式撤退，不将完整能力卸载等同于无副作用的暂时输出停用。
- `Entity.OnDisappearChanged #68193` 调用 `BObject.OnDisappearChanged #66544`，后者按消失状态将根 GameObject 设为非活跃或恢复活跃。造型仪 Aura 处于根子树。消失不等于死亡／回收；普通退出、进入回调有 Ability 附着和 source alive 检查；来源或目标失去空间存在则接触应失效，再出现视为新空间接触。未复测同帧 Unity callback 派发。

## 复跑

从仓库根目录执行，`--game` 替换为对应安装目录：

```sh
UV_CACHE_DIR="$PWD/.cache/uv" uv run --offline <batch>/extract.py --game "$game" --out /tmp/roberta-aura
```

本机 Python 版本更新后暂用同一已缓存的 capstone 5.0.7：

```sh
PYTHONPATH="$PWD/.cache/uv/environments-v2/extract-37a31fe9d0e1879e/lib/python3.14/site-packages" \
  python <batch>/extract.py --game "$game" --out /tmp/roberta-aura
```

通用 archive/replay 的热更新资源路径重建有限制；直接使用本脚本的 `PersistentData/Bundles/config/buff_template_holder.cb7c54.ab` 选择器核对热更新 Holder。

