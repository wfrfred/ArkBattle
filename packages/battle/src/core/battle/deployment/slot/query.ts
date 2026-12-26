import type { Ref } from "../../../common/ref.js";
import type { Deployment } from "../deployment.js";
import { resolve } from "../../../common/contribution.js";
import { apply } from "../../../common/modifier.js";
import type { State as BattleState } from "../../state.js";

export function resolveLimit(battle: BattleState, deployment: Ref<Deployment>): number | null {
    const { definition, limit } = deployment.get(battle)!.slot;

    return definition.limit === null ? null : apply(definition.limit, resolve(limit));
}

export function remaining(battle: BattleState, deployment: Ref<Deployment>): number | null {
    const limit = resolveLimit(battle, deployment);

    return limit === null ? null : Math.max(0, limit - deployment.get(battle)!.slot.used);
}
