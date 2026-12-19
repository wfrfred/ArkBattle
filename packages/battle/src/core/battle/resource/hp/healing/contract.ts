import type { Pending, Reason } from "../increase.js";
import type * as resource from "../../stage.js";
import type { IncreaseApplication } from "../../../../unit/capability/vitality/operations.js";
import type { Ref } from "../../../../common/ref.js";
import type { WorldPosition } from "../../../../geometry/coordinate.js";
import type { Unit } from "../../../../unit/unit.js";
import type { Vitality } from "../../../../unit/capability/vitality/capability.js";

export interface Event {
    readonly type: "HEAL";
    readonly target: Ref<Unit>;
    readonly position: WorldPosition | null;
    readonly amount: number;
    readonly tick: number;
}

export interface Parameters {
    readonly power: number;
    readonly multiplier: number;
}

export interface Request {
    readonly source: Ref<Unit> | null;
    readonly target: Ref<Unit & Vitality>;
    readonly parameters: Parameters;
}

export type Stage<Value> = resource.Stage<Request, Value>;

export interface Formulated {
    readonly amount: number;
}

export type Initial = Pending<Reason, "NORMAL" | "FIXED">;

export interface Prepared {
    readonly initial: Initial;
}

export type Application = IncreaseApplication;

export type Outcome =
    | { readonly type: "REJECTED" }
    | { readonly type: "CANCELLED"; readonly received: Pending }
    | { readonly type: "UNAVAILABLE"; readonly received: Pending }
    | {
          readonly type: "APPLIED";
          readonly received: Pending;
          readonly application: Application;
      };
