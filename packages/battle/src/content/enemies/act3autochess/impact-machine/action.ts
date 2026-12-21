import type { State as BattleState } from "../../../../core/battle/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { selfBind } from "../../../../core/effects/abnormal/index.js";
import { invincible } from "../../../../core/effects/protection/index.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { ref, type Unit } from "../../../../core/unit/index.js";
import { reportAction } from "../../../common/actions/event.js";
import { advance, takeOff, type Flight } from "./flight.js";
import type { ImpactMachine } from "./unit.js";

type State =
    | { readonly phase: "STARTING" | "DOCKED" }
    | { readonly phase: "MOVING"; readonly flight: Flight }
    | { readonly phase: "STOPPED"; readonly remainder: number; readonly balance: number };

type Phase = State["phase"] | "LAUNCHING" | "FALLING";

export function release(
    battle: BattleState,
    host: Ref<Unit>,
    definition: typeof selfBind | typeof invincible,
) {
    const effect = effects
        .forHost(battle, host)
        .find((entry) => entry.source === host && entry.definition === definition);

    return effect ? effects.remove(battle, ref(effect), "MODE_CHANGE") : battle;
}

export const launcher: actions.Definition<State, object, ImpactMachine> = {
    id: "Launch",
    normalAttack: false,
    applyWay: "NONE",
    period: { type: "FIXED", ticks: 0 },
    initialize: (state) => ({ state, value: { phase: "STARTING" } }),
    prepare: (state, _host, self) => ({
        state,
        value: self.state.phase === "DOCKED" ? {} : null,
    }),
    onStart: (battle, _host, self) => reportAction(battle, self),
    onTick: (battle, _host, self) =>
        battle.tick - self.startedAtTick >= 25 ? actions.finish(battle, ref(self)) : battle,
    onEnd(battle, host, _self, action, end) {
        if (end.type !== "FINISHED" || host.get(battle)?.lifecycle !== "ACTIVE") {
            return battle;
        }

        battle = actions.setState(battle, action, {
            phase: "MOVING",
            flight: takeOff(battle.tick),
        });

        return release(battle, host, selfBind);
    },
};

export function launch(battle: BattleState, host: Ref<Unit>): BattleState {
    const unit = host.get(battle);
    const action = unit && actions.hasAction(unit) && unit.action.actions.get(launcher);

    return action ? actions.start(battle, ref(action)).state : battle;
}

export function phase(unit: Unit): Phase {
    const action = actions.hasAction(unit) && unit.action.actions.get(launcher);
    if (!action) {
        throw new TypeError("expected impact machine");
    }

    if (action.execution?.lifecycle === "ACTIVE") {
        return "LAUNCHING";
    }
    if (unit.action.actions.get("FalldownImpl")?.execution?.lifecycle === "ACTIVE") {
        return "FALLING";
    }

    return action.state.phase;
}

export function select(battle: BattleState, self: ImpactMachine, limit: number) {
    const action = self.action.actions.get(launcher)!;
    if (action.state.phase !== "MOVING" || actions.hasExecution(battle, ref(self), null)) {
        return { state: battle, value: [] };
    }

    const flight = advance(battle, self, action.state.flight, limit);
    if (flight === null) {
        return { state: battle, value: ["FalldownImpl"] };
    }
    if (flight === action.state.flight) {
        return { state: battle, value: [] };
    }

    return {
        state: actions.setState(battle, ref(action), { phase: "MOVING", flight }),
        value: [],
    };
}
