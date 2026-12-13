import type { Pending, Reason } from "../increase.js";
import type * as receivingProtocol from "../../receiving.js";
import type { Unit } from "../../../../unit/unit.js";
import type { Vitality } from "../../../../unit/capability/vitality/capability.js";
import * as hooks from "../../../../hook.js";
import type * as resource from "../../stage.js";
import type { Application, Outcome, Parameters, Request } from "./contract.js";

export interface Context {
    readonly request: Request;
}

export type FormulaContext = resource.FormulaContext<Request>;

export type OutputContext = Context;

export interface ReceivingContext extends Context {
    readonly forbidden: ReadonlySet<Reason>;
}

export interface CommitContext extends ReceivingContext {
    readonly received: Pending;
}

export interface AppliedContext extends CommitContext {
    readonly application: Application;
}

export interface CompletedContext extends Context {
    readonly outcome: Outcome;
}

export type SourceFormulaHook = hooks.Hook<FormulaContext, Parameters>;

export type TargetFormulaHook = hooks.Hook<FormulaContext, Parameters>;

export type OutputHook = hooks.Hook<OutputContext, number>;

export type AppliedHook = hooks.Hook<AppliedContext, void>;

export type CompletedHook = hooks.Hook<CompletedContext, void>;

export type ReceivingHook = receivingProtocol.ReceivingHook<ReceivingContext, Reason>;

export const sourceFormula = hooks.key<SourceFormulaHook, Unit>(
    "resource.hp.healing.sourceFormula",
);

export const targetFormula = hooks.key<TargetFormulaHook, Unit & Vitality>(
    "resource.hp.healing.targetFormula",
);

export const sourceOutput = hooks.key<OutputHook, Unit>("resource.hp.healing.sourceOutput");

export const beforeReceive = hooks.key<ReceivingHook, Unit & Vitality>(
    "resource.hp.healing.beforeReceive",
);

export const targetApplied = hooks.key<AppliedHook, Unit & Vitality>(
    "resource.hp.healing.targetApplied",
);

export const sourceApplied = hooks.key<AppliedHook, Unit>("resource.hp.healing.sourceApplied");

export const completed = hooks.key<CompletedHook, Unit>("resource.hp.healing.completed");

export { dispatch } from "../../hook.js";
