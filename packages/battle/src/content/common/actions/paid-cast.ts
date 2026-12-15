import type { State as BattleState } from "../../../core/battle/index.js";
import type { Ref } from "../../../core/common/ref.js";
import type { Unit } from "../../../core/unit/index.js";
import * as actions from "../../../core/unit/capability/action/index.js";
import * as skills from "../../../core/unit/capability/skill/index.js";

type CastHost = Unit & actions.ActionCapability & skills.SkillCapability;

function configured<P extends object, E extends object, H extends object>(
    unit: Unit & actions.ActionCapability,
    cast: actions.Definition<P, E, H>,
): actions.Action<P, E> {
    const action = unit.action.actions.get(cast);
    if (action === undefined) {
        throw new RangeError(`unknown cast definition ${cast.id}`);
    }

    return action;
}

function checkHost(host: Ref<CastHost>, activation: skills.ActivationRef): void {
    if (host !== activation.host) {
        throw new TypeError("cast and activation must share a host");
    }
}

export function start<P extends object, E extends object, H extends object>(
    battle: BattleState,
    host: Ref<CastHost & NoInfer<H>>,
    activation: skills.ActivationRef,
    cast: actions.Definition<P, E, H>,
    failureReason: string,
): BattleState {
    checkHost(host, activation);
    const unit = host.get(battle);
    if (unit?.lifecycle !== "ACTIVE" || activation.get(battle)?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const started = actions.start(battle, actions.ref(configured(unit, cast)));

    return started.value === null
        ? skills.cancel(started.state, activation, failureReason)
        : started.state;
}

export function endActivation(
    battle: BattleState,
    activation: skills.ActivationRef,
    end: actions.End,
): BattleState {
    return end.type === "FINISHED"
        ? skills.finish(battle, activation)
        : skills.cancel(battle, activation, end.reason);
}

export function cancel<P extends object, E extends object, H extends object>(
    battle: BattleState,
    host: Ref<CastHost & NoInfer<H>>,
    activation: skills.ActivationRef,
    cast: actions.Definition<P, E, H>,
    activationOf: (state: NoInfer<E>) => skills.ActivationRef,
    reason: string,
): BattleState {
    checkHost(host, activation);
    const unit = host.get(battle);
    if (unit === undefined) {
        return battle;
    }

    const execution = configured(unit, cast).execution;

    return execution?.lifecycle === "ACTIVE" && activationOf(execution.state) === activation
        ? actions.cancel(battle, actions.ref(execution), reason)
        : battle;
}
