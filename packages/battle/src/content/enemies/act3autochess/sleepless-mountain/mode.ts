import { relations } from "../../../../core/battle/blocking/index.js";
import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import {
    isAttracted,
    isBlockFree,
    isLevitated,
    selfBind,
    silenceableAction,
} from "../../../../core/effects/abnormal/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { blocker, type Blocker } from "../../../../core/unit/capability/blocking/index.js";
import { hasRank } from "../../../../core/unit/capability/classification/index.js";
import { ref, update, type Unit } from "../../../../core/unit/index.js";
import { reportAction } from "../../../common/actions/event.js";
import { circle } from "../../common/aura.js";
import { pursuit, type Pursuer } from "../../mechanics/pursuit.js";
import type { Parameters } from "./parameters.js";
import type { SleeplessMountain } from "./unit.js";

const trace = pursuit({
    intervalTicks: secondsToTicks(1),
    layer: "ALL",
    offset: 0,
    preferUnengaged: true,
    clearOnMiss: true,
    clearOnArrival: true,
    fallback: "SELF",
});

export function permanent(source: Ref<Unit>): effects.Initial {
    return {
        source,
        scopes: [],
        expiration: { type: "INFINITE" },
        enabled: true,
        resistable: false,
        durable: false,
    };
}

export function installTrace(battle: BattleState, host: Ref<Pursuer>) {
    return effects.install(battle, host, trace, { ...permanent(host), durable: true }).state;
}

interface Timer {
    readonly returnAt: number;
    readonly retrying: boolean;
}

interface Mode {
    readonly phase: "Giant" | "SnowyMountain";
    readonly seated: Ref<effects.Effect<Timer>> | null;
}

function seated({ blocks, idleTicks }: Parameters, frozen: effects.Definition<object, Unit>) {
    const id = "sleepless-mountain/block";
    const capacity: effects.Definition<Timer, Unit & Blocker> = {
        id,
        group: null,
        initialize: (battle) => ({ returnAt: battle.tick + idleTicks, retrying: false }),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                blocker.setCapacityContribution({
                    id,
                    group: null,
                    value: [{ type: "ADD", value: blocks }],
                }),
            ),
        onDisable: (battle, self) =>
            update(battle, self.ref.host, blocker.removeCapacityContribution(id)),
    };

    return effects.composeEffect(capacity, [selfBind, frozen]);
}

function activeTimer(battle: BattleState, mode: Mode) {
    const effect = mode.seated?.get(battle);

    return effect?.lifecycle === "ACTIVE" ? effect : undefined;
}

export function restartTimer(battle: BattleState, host: Ref<SleeplessMountain>, idleTicks: number) {
    const mode = host.get(battle)!.action.actions.get(switchToGiant)!.state;
    const timer = activeTimer(battle, mode);

    // keep-switch is independent of the attack-reset countdown once the first attempt is due.
    return timer && !timer.state.retrying
        ? effects.setState(battle, effects.ref(timer), {
              returnAt: battle.tick + idleTicks,
              retrying: false,
          })
        : battle;
}

const transition = {
    normalAttack: false,
    applyWay: "NONE",
    period: { type: "FIXED", ticks: 0 },
    onStart: (battle, _host, self) => reportAction(battle, self),
    onTick: (battle, _host, self) =>
        battle.tick - self.startedAtTick >= 30 ? actions.finish(battle, ref(self)) : battle,
} satisfies Pick<actions.Definition, "normalAttack" | "applyWay" | "period" | "onStart" | "onTick">;

const change: actions.Definition<Mode, object, SleeplessMountain> = {
    id: "Switch2Giant",
    ...transition,
    initialize: (state) => ({ state, value: { phase: "Giant", seated: null } }),
    prepare(state, _host, self) {
        const timer = activeTimer(state, self.state);

        return { state, value: timer && state.tick >= timer.state.returnAt ? {} : null };
    },
    onEnd(battle, host, _self, action, end) {
        const mode = action.get(battle)?.state;
        if (
            end.type !== "FINISHED" ||
            mode?.phase !== "SnowyMountain" ||
            host.get(battle)?.lifecycle !== "ACTIVE"
        ) {
            return battle;
        }

        battle = actions.setState(battle, action, { phase: "Giant", seated: null });

        if (mode.seated) {
            battle = effects.remove(battle, mode.seated, "MODE_CHANGE");
        }

        return host.get(battle)?.lifecycle === "ACTIVE" ? installTrace(battle, host) : battle;
    },
};

export const switchToGiant = silenceableAction(change, "BLOCK_START");

export function phase(unit: Unit): "Giant" | "SnowyMountain" {
    const action = actions.hasAction(unit) && unit.action.actions.get(switchToGiant);
    if (!action) {
        throw new TypeError("expected sleepless mountain");
    }

    return action.state.phase;
}

export function switchToSnowy(
    parameters: Parameters,
    frozen: effects.Definition<object, Unit>,
): actions.Definition<object, object, SleeplessMountain> {
    const snow = seated(parameters, frozen);

    return {
        id: "Switch2Snowy",
        ...transition,
        initialize: (state) => ({ state, value: {} }),
        prepare: (state) => ({ state, value: {} }),
        onEnd(battle, host, _self, _action, end) {
            if (end.type !== "FINISHED" || host.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            battle = effects.removeMatching(
                battle,
                host,
                (effect) => effect.definition === trace,
                "MODE_CHANGE",
            );
            const { state, value } = effects.install(battle, host, snow, permanent(host));
            const owner = host.get(state);
            if (owner?.lifecycle !== "ACTIVE") {
                return state;
            }

            const effect = value && effects.get(state, value, snow);

            return actions.setState(state, ref(owner.action.actions.get(switchToGiant)!), {
                phase: "SnowyMountain",
                seated: effect ? effects.ref(effect) : null,
            });
        },
    };
}

function canSettle(battle: BattleState, self: SleeplessMountain, radius: number) {
    return circle(radius)(battle, self)
        .filter(targeting.damage(self)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND"]))
        .filter(hasRank)
        .some((target) => {
            const unit = ref(target);

            return (
                !relations(battle, unit).length &&
                !isBlockFree(battle, unit) &&
                !isLevitated(battle, unit) &&
                !isAttracted(battle, unit)
            );
        });
}

export function select(battle: BattleState, self: SleeplessMountain, parameters: Parameters) {
    const reverse = self.action.actions.get(switchToGiant)!;
    const busy = actions.hasExecution(battle, ref(self), null);
    const mode = reverse.state;
    const timer = activeTimer(battle, mode);
    if (timer && battle.tick >= timer.state.returnAt) {
        if (!busy && actions.canStart(battle, ref(reverse))) {
            return { state: battle, value: [reverse.definition.id] };
        }

        battle = effects.setState(battle, effects.ref(timer), {
            retrying: true,
            returnAt: battle.tick + secondsToTicks(0.1),
        });
    }
    if (busy) {
        return { state: battle, value: [] };
    }
    if (mode.phase === "Giant") {
        return {
            state: battle,
            value: [
                canSettle(battle, self, parameters.switchRange) ? "Switch2Snowy" : "normal-attack",
            ],
        };
    }

    return {
        state: battle,
        value: [
            (self.skill.sp?.value ?? 0) >= parameters.cost
                ? "Attract"
                : "sleepless-mountain/seated-attack",
        ],
    };
}
