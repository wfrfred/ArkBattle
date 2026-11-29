# ArkBattle Web

`arkbattle-web` 是可选的 Three.js 棋盘表现层，不参与 ArkBattle 的战斗规则。

- `arkbattle-web`：受控 `BoardStage`、Scene 类型、表现与拾取接口；不依赖 ArkBattle。
- `arkbattle-web/integration`：从 ArkBattle State 和 Event 投影 Scene，并提供历史记录 Runner。使用此入口的调用者同时安装 ArkBattle。
- `src/sandbox/`：项目内的演示调用者，不属于库的公共入口。游戏数据子模块只用于演示应用的构建。

Three.js (`three`) 是库的运行时 peer dependency，供调用者与 Renderer 共享同一个 Three.js 实例。`@types/three` 随库声明提供；Preact 仅用于 Sandbox。

## 本地开发与验收

从仓库根目录执行：

```sh
npm ci
npm run build
cd web
npm ci
npm run check
npm run dev
```

完整 Sandbox 构建需要已初始化的 `assets/arknights-game-data` 子模块。仅构建公共库时，在 Core 已构建后运行 `npm run build:lib`。

## 打包

在 Core 构建后运行 `npm run build:lib`，再从 `web/` 执行 `npm pack`。Web 包仅包含公共库构建产物，不包含 Sandbox 应用、游戏数据或动画资源。Core 自身可独立打包和使用。
