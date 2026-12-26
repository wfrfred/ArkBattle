# 内容构建与按需加载

调用方在构建机上读取原表，用 `arkbattle` 生成一份带版本的内容目录。浏览器按本局需要加载干员、敌人家族和关卡，随后在本地同步装配并推进战斗。构建工具在 Node.js 下运行，生成的运行入口可在 Node.js 或浏览器应用中使用。

## 一次构建

下面的例子假定调用方已准备好一张[可装配的关卡](level.md)，并选定支持的干员和敌人 ID。构建脚本显式传入游戏资料路径。

```js
import { loadEnemyDatabase, loadLevel, loadTables } from "arkbattle/data/load.js";
import { writeContent } from "arkbattle/build/content.js";
import { prepareLevel } from "arkbattle/build/level.js";

const data = new URL("./gamedata/", import.meta.url);
const tables = await loadTables(new URL("excel/", data));
const database = await loadEnemyDatabase(new URL("levels/enemydata/enemy_database.json", data));
const level = await loadLevel("./stage.json");
const stage = prepareLevel(level, { tables, tileDeploymentPrefabs: [] });
const version = await writeContent("./generated", {
    tables,
    database,
    operatorIds: ["char_208_melan"],
    enemyIds: ["enemy_1000_gopro"],
    levels: new Map([["demo", stage]]),
});
```

- 省略 `operatorIds` 或 `enemyIds` 时包含相应构造目录的全部登记项，空数组表示不提供该类入口。关卡按调用者提供的键登记。使用地块部署组件的地图需提供对应的 `tileDeploymentPrefabs`。
- [writeContent](../../packages/battle/src/build/content.ts) 写出 `index.mjs`、类型声明、各动态模块和 `manifest.json`。清单列出版本、各干员支持的模组 ID、各敌人支持的等级和关卡 ID。请使用独立的干净输出目录，生成器不清理旧文件。
- 生成的 ESM 源码引用 `arkbattle` 包。用生成时的同一份引擎打包应用，保留动态导入和代码分割，再托管产物。需要对接构建插件时，调用 `buildContent(options)` 直接取得内存中的模块源码和目录信息，参见[沙盒插件](../../apps/sandbox/sandbox-data-plugin.mjs)。
- 版本覆盖构建所用的 Core、Content、Data 编译代码以及生成的加载映射和模块内容。独立玩法规则、外部资料和表现资源的版本由调用者管理。美术资源可以[单独导出和托管](../../packages/web/README.md#可选静态素材导出)。

## 每局输入

服务端可下发内容版本、关卡键、出怪选择和涉及的敌人 ID、种子、编队 ID 与养成配置，以及玩法要求的布阵或操作序列。应用自行定义消息格式，按需扩展自己的 Meta 数据。客户端只需获取匹配版本的应用和静态分块。原表、构造函数和战斗状态无需随每局消息传输。

以下示例的 `match.configuration` 使用 [Level 的 Configuration](level.md)，包含 `schedule` 和 `rngState`。`match.squad` 每项带有 `id` 和[干员配置](../../packages/battle/src/content/operators/resolver.ts)。出怪选择涉及随机候选或分支时，`match.enemyIds` 应覆盖编译这些动作时可能查询的所有直接出怪 ID。

```js
import { content } from "./generated/index.mjs";
import { createLevel } from "arkbattle/content/level/create.js";
import { initialize } from "arkbattle/core/battle/index.js";

export async function start(match) {
    content.assertVersion(match.version);
    const [stage, resolveEnemy, roster] = await Promise.all([
        content.loadLevel(match.levelId),
        content.loadEnemies(match.enemyIds),
        Promise.all(match.squad.map(async ({ id, configuration }) => {
            const operator = await content.loadOperator(id);
            return operator.resolve(configuration);
        })),
    ]);
    const input = createLevel(stage.level, { ...stage.sources, resolveEnemy }, match.configuration);
    return initialize({
        ...input,
        deployments: input.deployments.map((account) => account.id === "player"
            ? {
                ...account,
                initialCards: [...account.initialCards, ...roster],
                initialEffects: [...account.initialEffects, ...roster.flatMap((entry) => entry.effects)],
            }
            : account),
    });
}
```

[加载入口](../../packages/battle/src/content/loader.ts)的 `operatorIds`、`enemyIds`、`levelIds` 可直接枚举。版本不匹配或请求未登记的 ID 时调用失败。加载完成后，`resolveEnemy` 仅接受这次请求的 ID。同一家族可以共享代码和资料。干员的 `resolve` 用同一份参数生成主牌、关联牌与编队效果。向 `initialCards` 传入完整的编队条目，向 `initialEffects` 传入展开后的效果。单人关卡将编队按输入顺序合入 `player` 账户，保留关卡抽取后推进过的随机状态。使用自有出兵规则时，可调用 `createField` 后自行提供调度与种子。

## 裁剪范围

| 内容 | 构建时保留的资料 |
| --- | --- |
| [干员](../../packages/battle/src/build/operators.ts) | 逐技能用最高精英阶段、等级和技能等级解析无模组及各支持模组的最高阶段，收集角色、召唤物和技能记录，保留支持的模组资料。范围和信赖表跨干员共享。 |
| [敌人](../../packages/battle/src/build/enemies.ts) | 按家族收集各 ID 各等级实际读取的数据库记录，包含派生敌人。已选 ID 在关卡中声明的覆写也参与收集。应用自行提供的额外覆写可在构建时通过 `enemyOverrides` 传入。 |
| [关卡](../../packages/battle/src/build/level.ts) | 保留调用者传入的关卡对象，附带装配战场时读取的预置角色和技能记录，以及地图所用地块各自首个匹配的部署 Prefab。关卡裁切和玩法筛选由调用者完成。 |

资料子集仅承诺满足对应内容的构造需求。新增内容若在低阶段或特定配置下才读取额外记录，须让构建阶段也覆盖这些依赖。未登记为直接出怪的派生项可随本体加载。浏览器入口避免静态导入完整的干员或敌人构造目录。

[生成包回归](../../packages/battle/test/content/level/create.test.js)通过实际生成的模块装配关卡、编队和预置，并验证关卡覆写改变的死亡召唤物能在战斗中出现。
