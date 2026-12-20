declare module "virtual:sandbox-data" {
    export const sandboxData: import("./data.js").SandboxData;
}

declare module "virtual:sandbox-enemies" {
    import type { EnemyResolver } from "arkbattle/content/enemies/resolver.js";

    export const loaders: ReadonlyMap<
        string,
        () => Promise<{ readonly resolveEnemy: EnemyResolver }>
    >;
}

declare module "virtual:sandbox-operators" {
    import type { Tables } from "arkbattle/data/tables.js";
    import type { InitialEffect } from "arkbattle/core/battle/index.js";
    import type {
        Definition as CardDefinition,
        UnitDefinition,
    } from "arkbattle/core/battle/deployment/deck/card/index.js";
    import type { MachineParameters } from "arkbattle/content/operators/supporter/artificer/roberta/parameters.js";

    interface Parameters {
        readonly machine?: MachineParameters;
    }

    interface OperatorContent {
        readonly tables: Tables;
        readonly tokenId?: string;
        readonly resolve: (
            selection: import("./catalog.js").OperatorSelection,
            tables: Tables,
        ) => Parameters;
        readonly create: (params: Parameters) => UnitDefinition;
        readonly createCard: (params: Parameters) => CardDefinition;
        readonly createRosterEffects?: (params: Parameters) => readonly InitialEffect[];
    }

    export const catalog: readonly import("./catalog.js").OperatorOption[];
    export const loaders: ReadonlyMap<string, () => Promise<OperatorContent>>;
}
