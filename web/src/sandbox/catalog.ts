import type {
    Configuration,
    SkillSelection,
    Unlock,
} from "arkbattle/content/operators/common/parameters/configuration.js";

export interface OperatorSelection extends Configuration, SkillSelection {
    readonly id: string;
}

export interface OperatorOption {
    readonly id: string;
    readonly name: string;
    readonly professionId: string;
    readonly branchId: string;
    readonly profession: string;
    readonly branch: string;
    readonly rarity: number;
    readonly maxLevels: readonly number[];
    readonly maxPotential: number;
    readonly skills: readonly {
        readonly id: string;
        readonly name: string;
        readonly unlock: Unlock;
        readonly levels: readonly Unlock[];
    }[];
    readonly modules: readonly {
        readonly id: string;
        readonly name: string;
        readonly icon: string;
        readonly type: string;
        readonly unlock: Unlock;
        readonly trust: readonly number[];
        readonly supported: boolean;
    }[];
    readonly initial: OperatorSelection;
}
