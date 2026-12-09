# 公共 Buff 竞争键与模板引用快扫

2026-12-09。输入为仓库固定第三方镜像提交 `9a71210244df6a1db918b9637a43418c4727a5fd` 的 `buff_table.json` 与 `battle/buff_template_data.json`。字节指纹见 [scan.json](scan.json)。不将镜像的内容绑定冒充当前安装客户端实机。普通覆盖键归并、优先级、候补与派生生命周期沿用 [Case 01 §8–9](../../cases/01-buff-installation-and-parent-scope.md)，不重复反编译。

## 选择与完整性边界

- 115 个 DB descriptor，9,325 个行为模板，递归找到 6,020 个内嵌 descriptor。原始声明 DEFAULT 4,530、UNIQUE 803、STACK 500、EXTEND 181、EXTEND_TIME 6。
- 排除 disableOverride 及 independentCharacterSource 的局部组，按显式 overrideKey 或 buffKey 记录不分来源的 DEFAULT 候选；loadFromDB / CreateBuffById 有确定字符串键时关联 DB。共 2,844 个候选键，其中 278 个由多个模板引用；DB 中有 84 个不分来源的 DEFAULT 键。
- 这些数量是**静态键与模板引用**，不是不同干员数量或真实运行中同时生效次数。未扫描全客户端 Prefab、动态黑板键、热更新及关卡动态赋值；未知 DB 引用保留，不能解释成无效内容。只在相同有效覆盖键与组政策有证据时判断竞争，不会因复用一个 templateKey 自动合并。
- `selectedNodes` 只保存决定损伤类别、作用方向或通用业务的节点投影。完整参数需按模板名和 JSON pointer 查固定镜像。

具体机制结论见 [Case 01](../../cases/01-buff-installation-and-parent-scope.md)、[Case 09](../../cases/09-skill-mechanisms-and-requirements.md) 和 [Case 38](../../cases/38-damage-classification-and-permissions.md)。既有虚弱等实际客户端证据不以本次静态清单替代。

## 复跑

在仓库根目录、同镜像版本执行：

```sh
python -B docs/research/evidence/core-standard-groups-20261209/scan.py \
  --out /tmp/arkbattle-standard-groups.json
```

核对输入指纹、计数、DB alias、模板引用位置和字段投影。
