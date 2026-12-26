# ArkBattle Stronghold

`arkbattle-stronghold` 承载卫戍协议的对局规则，供客户端与服务端共用。当前已接入构建和检查，尚无公开玩法接口。

[整备、占格与战斗交接](../../docs/research/cases/117-stronghold-preparation-and-battle.md)梳理从招募、布阵到联防与领袖战的规则和证据。[规程盟约接入设计](COVENANTS.md)列出终极模拟的 26 个盟约、激活条件、层数与效果。

## 职责

| 问题 | 归属 |
| --- | --- |
| 本局能招募谁、花多少钱、如何升级和推进回合 | Stronghold 管理跨回合的玩法状态 |
| 本回合使用哪张地图、哪些敌人、何种编队与强化 | Stronghold 选择配置，通过 Battle 的公开入口装配战斗输入和自动部署命令 |
| 敌人如何行动、伤害如何结算、关卡如何执行出怪计划 | [Battle](../../docs/architecture/ARCHITECTURE.md) 的 Content 与 Core |
| 如何关联两侧首领的生命、何时结束回合、如何判胜 | Stronghold 组合战斗机制，读取战斗结果并推进对局 |
| 如何绘制棋盘、处理玩家操作、管理房间与连接 | [表现库](../web/README.md)、[客户端](../../apps/stronghold/)与[服务端](../../apps/server/) |

## 依赖与重算

本包单向依赖 `arkbattle`。规则代码使用显式输入和随机种子，保持在浏览器与 Node.js 中可运行。应用负责计时、网络、持久化和[按需加载战斗内容](../../docs/architecture/build.md)。Web 使用的 `packages/web/vendor/stronghold` 是第三方特效运行时的来源，与本包相互独立。

对局协议由玩法层定义。重算所需的资料包括匹配的规则与战斗内容版本、初始配置、种子和有序操作。客户端取得输入后在本地装配并推进战斗。序列化范围不包含带回调的 Definition、运行时 Ref 或中途 BattleState。

[沙盒](../../apps/sandbox/)目前保留[布阵](../../apps/sandbox/src/formation.ts)、[波次](../../apps/sandbox/src/waves.ts)和[双人首领](../../apps/sandbox/src/boss-pair.ts)演示。正式接入时按确认的玩法规则迁移，调试选项和演示预设留在沙盒。

## 开发

在仓库根目录执行以下命令。单包测试会先构建战斗包和玩法包，无需 Web 渲染子模块。

```sh
npm run build -w arkbattle -w arkbattle-stronghold
npm run check -w arkbattle-stronghold
npm test -w arkbattle-stronghold
```

测试从对局契约选取代表场景。涉及战斗时验证玩法输入和可观察的回合结果，战斗机制本身由所属包覆盖。
