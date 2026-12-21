import {
    emitContentEvent,
    type Result,
    type State as BattleState,
} from "../../../core/battle/index.js";
import type { Ref } from "../../../core/common/ref.js";
import { allows } from "../../../core/restriction.js";
import * as actions from "../../../core/unit/capability/action/index.js";
import type { Unit } from "../../../core/unit/index.js";
import { faceTarget, type ScaledAttackTiming, type State as AttackState } from "./attack.js";
import { attackSessionEnded } from "./event.js";

export interface State {
    readonly inSession: boolean;
}

export function isInSession(state: object): boolean {
    return "inSession" in state && state.inSession === true;
}

export function initialize(battle: BattleState): Result<State> {
    return { state: battle, value: { inSession: false } };
}

export function timing(self: State, first: ScaledAttackTiming): ScaledAttackTiming {
    return self.inSession ? { ...first, beginTicks: 0 } : first;
}

function setInSession(
    battle: BattleState,
    action: Ref<actions.Action<State>>,
    inSession: boolean,
): BattleState {
    const { state } = action.get(battle)!;

    return state.inSession === inSession
        ? battle
        : actions.setState(battle, action, { ...state, inSession });
}

export function reset(battle: BattleState, action: Ref<actions.Action<State>>): BattleState {
    const current = action.get(battle)!;
    if (!current.state.inSession) {
        return battle;
    }

    return emitContentEvent(setInSession(battle, action, false), attackSessionEnded, {
        host: action.host,
        actionId: current.definition.id,
    });
}

export const onStart: actions.ExecutionCallback<State, object, object> = (
    battle,
    _host,
    _self,
    action,
) => setInSession(battle, action, true);

export const faceTargetOnStart: actions.ExecutionCallback<State, AttackState, object> = (
    battle,
    host,
    self,
    action,
) => faceTarget(onStart(battle, host, self, action), host, self);

export const onEnd: NonNullable<actions.Definition<State>["onEnd"]> = (
    battle,
    _host,
    _self,
    action,
    end,
) => (end.type === "CANCELLED" ? setInSession(battle, action, false) : battle);

export function select<P extends State, E extends object>(
    battle: BattleState,
    self: Unit & actions.ActionCapability,
    attack: actions.Definition<P, E, never>,
    eligible: boolean,
    fallback: readonly string[] = [],
): Result<readonly string[]> {
    if (eligible && allows(battle, { self, definition: attack }, self.action.restrictions)) {
        return { state: battle, value: [attack.id] };
    }

    const current = self.action.actions.get(attack)!;
    if (current.execution === null && current.state.inSession) {
        battle = reset(battle, actions.ref(current));
    }

    return { state: battle, value: fallback };
}
