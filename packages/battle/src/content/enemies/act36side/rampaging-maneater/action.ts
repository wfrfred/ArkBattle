import type { State as BattleState } from "../../../../core/battle/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import {
    fearImmunity,
    frozenImmunity,
    levitateImmunity,
    selfBind,
    silenceableAction,
    sleepImmunity,
    stunImmunity,
} from "../../../../core/effects/abnormal/index.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { shiftable, type Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { ref, update, type Unit } from "../../../../core/unit/index.js";
import { create as createAttack } from "../../../common/actions/attack.js";
import { reportAction } from "../../../common/actions/event.js";
import { selectRangedTarget } from "../../common/targeting.js";
import { devour, meal } from "./devour.js";
import type { Parameters } from "./parameters.js";
import type { RampagingManeater } from "./unit.js";

const stationary: effects.Definition<object, Unit & Shiftable> = {
    id: "rampaging-maneater/stationary",
    group: null,
    initialize: () => ({}),
    onEnable: (battle, self) =>
        update(
            battle,
            self.ref.host,
            shiftable.setRestriction({
                id: `@effect/${self.id}/stationary`,
                group: null,
                value: { allows: () => false },
            }),
        ),
    onDisable: (battle, self) =>
        update(battle, self.ref.host, shiftable.removeRestriction(`@effect/${self.id}/stationary`)),
};

const protection = [
    selfBind,
    stunImmunity,
    levitateImmunity,
    frozenImmunity,
    sleepImmunity,
] as const;
const swallowing = effects.composeEffect(stationary, protection);
const digesting = effects.composeEffect(stationary, [...protection, fearImmunity]);

function protect(
    battle: BattleState,
    host: Ref<RampagingManeater>,
    execution: actions.ExecutionRef,
    definition: typeof swallowing,
) {
    return effects.install(battle, host, definition, {
        source: host,
        scopes: [execution],
        expiration: { type: "INFINITE" },
        enabled: true,
        resistable: false,
        durable: false,
    }).state;
}

const attack = createAttack<RampagingManeater>({
    id: "normal-attack",
    normalAttack: true,
    applyWay: "MELEE",
    period: { type: "FIXED", ticks: 0 },
    hitType: null,
    timing: {
        type: "FIXED",
        durationTicks: 45,
        triggers: [{ type: "RELEASE", offsetTicks: 24 }],
    },
    select: (battle, host) => ({
        state: battle,
        value: selectRangedTarget(battle, host.get(battle)!, 1, ["GROUND", "AIR"]),
    }),
    onRelease: (battle, host, self) => protect(battle, host, ref(self), swallowing),
    output: (battle, _host, self) => devour(battle, ref(self), self.state.round.targets[0]),
    onEnd(battle, host, self, _action, end) {
        const held = meal(battle, host);

        return end.type === "CANCELLED" && held?.source === self.state.round.targets[0]
            ? effects.remove(battle, ref(held), "INTERRUPTED")
            : battle;
    },
});

export function digestingMeal(battle: BattleState, self: RampagingManeater) {
    return (
        self.action.actions.get(attack)!.execution === null && meal(battle, ref(self)) !== undefined
    );
}

export function createActions({ digestionTicks }: Parameters) {
    const eat: actions.Definition<
        object,
        { readonly holder: Ref<effects.Effect> },
        RampagingManeater
    > = {
        id: "Eat",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const held = meal(battle, host);

            return { state: battle, value: held ? { holder: ref(held) } : null };
        },
        onStart(battle, host, self) {
            battle = reportAction(battle, self);

            return protect(battle, host, ref(self), digesting);
        },
        onTick(battle, _host, self) {
            if (self.state.holder.get(battle)?.lifecycle !== "ACTIVE") {
                return actions.cancel(battle, ref(self), "INTERRUPTED");
            }

            return battle.tick - self.startedAtTick >= digestionTicks
                ? actions.finish(battle, ref(self))
                : battle;
        },
        onEnd: (battle, _host, self, _action, end) =>
            effects.remove(
                battle,
                self.state.holder,
                end.type === "FINISHED" ? "DIGESTED" : "INTERRUPTED",
            ),
    };

    return {
        engagementAttack: null,
        definitions: [attack, silenceableAction(eat, "BLOCK_START")],
        select(battle, self) {
            const host = ref(self);
            if (actions.hasExecution(battle, host, null)) {
                return { state: battle, value: [] };
            }

            return { state: battle, value: [meal(battle, host) ? eat.id : attack.id] };
        },
    } satisfies Pick<
        actions.CapabilityDefinition<RampagingManeater>,
        "engagementAttack" | "definitions" | "select"
    >;
}
