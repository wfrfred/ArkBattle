import * as receiving from "../../receiving.js";
import type * as resource from "../../stage.js";
import type { AttackType, ApplyWay } from "../../damage.js";
import type { Ref } from "../../../../common/ref.js";
import type { WorldPosition } from "../../../../geometry/coordinate.js";
import type { Unit } from "../../../../unit/unit.js";
import type { Elemental, Type } from "../../../../unit/capability/elemental/capability.js";
import type { DamageApplication } from "../../../../unit/capability/elemental/operations.js";

export type Nature = "DAMAGE" | "ENVIRONMENT";

export interface Event {
    readonly type: "ELEMENTAL_INJURY";
    readonly target: Ref<Unit>;
    readonly position: WorldPosition;
    readonly elementType: Type;
    readonly amount: number;
    readonly tick: number;
}

export interface Parameters {
    readonly type: Type;
    readonly power: number;
}

export interface Request {
    readonly attackType: AttackType;
    readonly applyWay: ApplyWay;
    readonly nature: Nature;
    readonly source: Ref<Unit> | null;
    readonly target: Ref<Unit & Elemental>;
    readonly parameters: Parameters;
}

export type Stage<Value> = resource.Stage<Request, Value>;

export type Basis = Parameters;

export interface Formulated {
    readonly basis: Basis;
    readonly amount: number;
}

export type Initial = Pending<Reason, "NORMAL" | "FIXED">;

export interface Prepared {
    readonly basis: Basis;
    readonly initial: Initial;
}

export type Reason = "UNSPECIFIED" | "UNHURTABLE" | "INTERRUPT";

export type Pending<
    R extends Reason = Reason,
    T extends receiving.State = receiving.State,
> = receiving.Pending<R, T>;

export type Next<T extends receiving.State, R extends Reason> = receiving.Next<T, R, Reason>;

export const fix: receiving.Fix<Reason> = receiving.fix;

export const cancel: receiving.Cancel<Reason> = receiving.cancel;

export type Application = DamageApplication;

export type Outcome =
    | { readonly type: "REJECTED" }
    | { readonly type: "CANCELLED"; readonly received: Pending }
    | { readonly type: "UNAVAILABLE"; readonly received: Pending }
    | { readonly type: "APPLIED"; readonly received: Pending; readonly application: Application };
