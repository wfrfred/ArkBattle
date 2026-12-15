import type { State } from "../../../../core/battle/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as projectiles from "../../../../core/projectile/index.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import type { ReleaseState } from "../../../common/actions/attack.js";

export interface Volley {
    readonly shots: readonly Ref<projectiles.Projectile>[];
    readonly finishAt: number | null;
}

export type Execution = actions.Execution<ReleaseState<Volley>>;

export const empty: Volley = { shots: [], finishAt: null };

export function recover(battle: State, execution: Ref<Execution>, recovery: number) {
    const current = execution.get(battle);
    if (current?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const { round } = current.state;
    if (round.data.shots.some((shot) => shot.get(battle)?.lifecycle === "ACTIVE")) {
        return battle;
    }

    return actions.setExecutionState(battle, execution, {
        ...current.state,
        round: { ...round, data: { ...round.data, finishAt: battle.tick + recovery } },
    });
}

export function track(battle: State, execution: Ref<Execution>, shot: Ref<projectiles.Projectile>) {
    const current = execution.get(battle)!;
    const { round } = current.state;
    const shots = [...round.data.shots, shot];

    return actions.setExecutionState(battle, execution, {
        ...current.state,
        round: { ...round, data: { ...round.data, shots, finishAt: null } },
    });
}

export function canFinish(battle: State, _host: Ref<Unit>, self: Execution) {
    const { finishAt } = self.state.round.data;

    return finishAt !== null && battle.tick >= finishAt;
}

export function clear(battle: State, self: Execution) {
    for (const shot of self.state.round.data.shots) {
        battle = projectiles.remove(battle, shot, "EXPLICIT");
    }

    return battle;
}
