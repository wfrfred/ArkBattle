export type { Options, Exclusion } from "../../../../hook.js";

export type { AttackType, AttackHit, ApplyWay } from "../../damage.js";

export type {
    Event,
    DamageType,
    Nature,
    AttackParameters,
    AttackParametersInput,
    Penetration,
    Parameters,
    ParametersInput,
    Request,
    RequestInput,
    Stage,
    Basis,
    Formulated,
    Initial,
    Prepared,
    Application,
    Outcome,
} from "./contract.js";

export { createRequest } from "./contract.js";

export type {
    Context,
    FormulaContext,
    OutputContext,
    ReceivingContext,
    CommitContext,
    AppliedContext,
    CompletedContext,
    SourceFormulaHook,
    TargetFormulaHook,
    OutputHook,
    ReceivingHook,
    AppliedHook,
    CompletedHook,
} from "./hook.js";

export {
    sourceFormula,
    targetFormula,
    sourceOutput,
    beforeReceive,
    targetApplied,
    sourceApplied,
    completed,
} from "./hook.js";

export { formula, output, deal } from "./operations.js";

export { apply, type ApplyOptions } from "./apply.js";
