import type { Penetration } from "../../../../unit/capability/offense/capability.js";
import type * as resource from "../../stage.js";
import type { Pending, Reason } from "../decrease.js";
import type { AttackType, AttackHit, ApplyWay } from "../../damage.js";
import type { DecreaseApplication } from "../../../../unit/capability/vitality/operations.js";
import type { Ref } from "../../../../common/ref.js";
import type { WorldPosition } from "../../../../geometry/coordinate.js";
import type { Unit } from "../../../../unit/unit.js";
import type { Vitality } from "../../../../unit/capability/vitality/capability.js";

export type DamageType = "PHYSICAL" | "ARTS" | "TRUE" | "ELEMENTAL";

export type Nature = "DAMAGE" | "ENVIRONMENT" | "LOSS";

export type Event = {
    readonly type: "DAMAGE";
    readonly target: Ref<Unit>;
    readonly damageType: DamageType;
    readonly tick: number;
} & (
    | { readonly cancelReason: null; readonly amount: number; readonly position: WorldPosition }
    | { readonly cancelReason: Reason; readonly amount: 0; readonly position: WorldPosition | null }
);

export interface AttackParameters {
    readonly power: number;
    readonly multiplier: number;
    readonly addition: number;
}

export type { Penetration } from "../../../../unit/capability/offense/capability.js";

export type Parameters =
    | {
          readonly type: "PHYSICAL" | "ARTS" | "WEAK";
          readonly attack: AttackParameters;
          readonly penetration: Penetration;
      }
    | {
          readonly type: "TRUE" | "ELEMENTAL";
          readonly attack: AttackParameters;
      };

export interface Request {
    readonly attackType: AttackType;
    readonly attackHit: AttackHit | null;
    readonly applyWay: ApplyWay;
    readonly nature: Nature;
    readonly hitRecovery: boolean;
    readonly source: Ref<Unit> | null;
    readonly killer: Ref<Unit> | null;
    readonly target: Ref<Unit & Vitality>;
    readonly parameters: Parameters & { readonly type: DamageType };
}

export type AttackParametersInput = Pick<AttackParameters, "power"> &
    Partial<Omit<AttackParameters, "power">>;

export type ParametersInput =
    | {
          readonly type: "PHYSICAL" | "ARTS";
          readonly attack: AttackParametersInput;
          readonly penetration?: Partial<Penetration>;
      }
    | {
          readonly type: "TRUE" | "ELEMENTAL";
          readonly attack: AttackParametersInput;
      };

export type RequestInput = Pick<Request, "source" | "target" | "applyWay" | "attackHit"> &
    Partial<Omit<Request, "source" | "target" | "applyWay" | "attackHit" | "parameters">> & {
        readonly parameters: ParametersInput;
    };

export function createRequest(input: RequestInput): Request {
    const {
        source,
        target,
        applyWay,
        attackHit,
        killer = source,
        attackType = "NORMAL",
        nature = "DAMAGE",
        hitRecovery = true,
        parameters,
    } = input;
    const attack: AttackParameters = {
        power: parameters.attack.power,
        multiplier: parameters.attack.multiplier ?? 1,
        addition: parameters.attack.addition ?? 0,
    };

    return {
        source,
        killer,
        target,
        applyWay,
        attackType,
        attackHit,
        nature,
        hitRecovery,
        parameters:
            parameters.type === "PHYSICAL" || parameters.type === "ARTS"
                ? {
                      type: parameters.type,
                      attack,
                      penetration: {
                          fixed: parameters.penetration?.fixed ?? 0,
                          proportional: parameters.penetration?.proportional ?? 0,
                      },
                  }
                : { type: parameters.type, attack },
    };
}

export type Stage<Value> = resource.Stage<Request, Value>;

export interface Basis {
    readonly type: DamageType;
    readonly power: number;
}

export interface Formulated {
    readonly basis: Basis;
    readonly amount: number;
}

export type Initial = Pending<Reason, "NORMAL" | "FIXED">;

export interface Prepared {
    readonly basis: Basis;
    readonly initial: Initial;
}

export type Application = DecreaseApplication;

export type Outcome =
    | { readonly type: "REJECTED" }
    | { readonly type: "CANCELLED"; readonly received: Pending }
    | { readonly type: "UNAVAILABLE"; readonly received: Pending }
    | {
          readonly type: "APPLIED";
          readonly received: Pending;
          readonly application: Application;
          readonly killed: boolean;
      };
