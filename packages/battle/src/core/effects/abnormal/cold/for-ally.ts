import type { State as BattleState } from "../../../battle/state.js";
import type { Ref } from "../../../common/ref.js";
import {
    allowsAdmission,
    forHost,
    install,
    ref,
    remove,
    setExpiration,
    type Definition,
    type Effect,
} from "../../../effect/index.js";
import { fullDuration, refreshTime } from "../../../effect/expiration.js";
import { available } from "../../../lifetime/index.js";
import type { Unit } from "../../../unit/unit.js";
import { hasImmunity } from "../rules.js";
import { frozenForAlly } from "./frozen.js";
import { apply, coldSpeed, FROZEN_IMMUNITY_ID } from "./shared.js";

export type ColdForAllyDefinition = Definition<object, Unit>;

function activeRoot(battle: BattleState, host: Ref<Unit>, definition: Effect["definition"]) {
    return forHost(battle, host).find(
        (effect) =>
            effect.componentOf === null &&
            effect.lifecycle === "ACTIVE" &&
            effect.definition.id === definition.id &&
            available(battle, ref(effect)),
    );
}

function refreshFromCold(battle: BattleState, existing: Effect, incoming: Effect): BattleState {
    return setExpiration(
        battle,
        ref(existing),
        refreshTime(
            existing.expiration,
            fullDuration(incoming.expiration, battle.tick),
            battle.tick,
        ),
    );
}

function convertColdForAlly(
    battle: BattleState,
    incoming: Effect<object, Unit>,
    freeze: Effect | undefined,
): BattleState {
    const host = incoming.ref.host;
    if (freeze === undefined) {
        battle = install(battle, host, frozenForAlly, {
            source: incoming.source,
            scopes: [],
            expiration: incoming.expiration,
            resistable: incoming.resistable,
            durable: incoming.durable,
            enabled: true,
        }).state;
    } else if (
        allowsAdmission(battle, {
            host,
            source: incoming.source,
            definition: frozenForAlly,
            resistable: incoming.resistable,
        })
    ) {
        battle = refreshFromCold(battle, freeze, incoming);
    }

    // Native FinishBuffsById runs even when Frozen Anti rejects the conversion.
    for (const effect of forHost(battle, host)) {
        if (
            effect.componentOf === null &&
            effect.definition.id === coldForAlly.id &&
            available(battle, ref(effect))
        ) {
            battle = remove(battle, ref(effect), "CONVERTED");
        }
    }

    return battle;
}

export const coldForAlly: ColdForAllyDefinition = {
    id: "control/cold/for-ally",
    group: null,
    initialize: () => ({}),
    ...coldSpeed,
    onInstall(battle, self) {
        if (self.componentOf !== null) {
            return battle;
        }

        const host = self.ref.host;
        const previous = activeRoot(battle, host, coldForAlly);
        const freeze = activeRoot(battle, host, frozenForAlly);
        if (
            (previous !== undefined || freeze !== undefined) &&
            !hasImmunity(battle, host, { id: FROZEN_IMMUNITY_ID })
        ) {
            return convertColdForAlly(battle, self, freeze);
        }
        if (previous !== undefined) {
            battle = refreshFromCold(battle, previous, self);

            return remove(battle, ref(self), "OVERRIDDEN");
        }

        return battle;
    },
};

export function applyColdForAlly(
    battle: BattleState,
    target: Ref<Unit>,
    source: Ref<Unit> | null,
    durationTicks: number,
): BattleState {
    return apply(battle, target, source, durationTicks, coldForAlly);
}
