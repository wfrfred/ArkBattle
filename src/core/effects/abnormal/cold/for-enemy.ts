import type { State as BattleState } from "../../../battle/state.js";
import type { Ref } from "../../../common/ref.js";
import {
    forHost,
    install,
    ref,
    remove,
    setEnabled,
    setState,
    type Definition,
    type Effect,
} from "../../../effect/index.js";
import { available } from "../../../lifetime/index.js";
import type { Unit } from "../../../unit/unit.js";
import { hasImmunity } from "../rules.js";
import { frozenForEnemy } from "./frozen.js";
import { apply, coldSpeed, COLD_IMMUNITY_ID } from "./shared.js";

export interface ColdForEnemyState {
    readonly triggered: boolean;
    readonly derivedFreeze: Ref<Effect> | null;
    readonly speedDebuff: Ref<Effect> | null;
}

export type ColdForEnemyEffect = Effect<ColdForEnemyState, Unit>;

export type ColdForEnemyDefinition = Definition<ColdForEnemyState, Unit>;

const coldSpeedDebuff: Definition<object, Unit> = {
    id: "control/cold/for-enemy/speed-debuff",
    group: null,
    initialize: () => ({}),
    ...coldSpeed,
};

function isColdForEnemy(effect: Effect): effect is ColdForEnemyEffect {
    return effect.definition.id === coldForEnemy.id;
}

function live(battle: BattleState, reference: Ref<Effect> | null): reference is Ref<Effect> {
    return reference !== null && available(battle, reference);
}

// Frozen immunity does not recreate an ended speed debuff while its derived freeze survives.
function syncColdSpeed(battle: BattleState, self: ColdForEnemyEffect): BattleState {
    const reference = ref(self);
    if (self.lifecycle !== "ACTIVE" || !available(battle, reference)) {
        return battle;
    }

    const { derivedFreeze, speedDebuff } = self.state;
    if (
        hasImmunity(battle, self.ref.host, { id: COLD_IMMUNITY_ID }) ||
        (live(battle, derivedFreeze) && derivedFreeze.get(battle)?.lifecycle === "ACTIVE")
    ) {
        return live(battle, speedDebuff) ? remove(battle, speedDebuff, "SUPPRESSED") : battle;
    }
    if (live(battle, derivedFreeze) || live(battle, speedDebuff)) {
        return battle;
    }

    const result = install(battle, self.ref.host, coldSpeedDebuff, {
        source: self.source,
        scopes: [reference],
        expiration: { type: "INFINITE" },
        resistable: false,
        durable: false,
        enabled: true,
    });
    const current = reference.get(result.state);

    return current === undefined || current.lifecycle === "ENDING"
        ? result.state
        : setState(result.state, reference, { ...current.state, speedDebuff: result.value });
}

export function syncColdSpeeds(battle: BattleState, host: Ref<Unit>): BattleState {
    for (const candidate of forHost(battle, host).filter(isColdForEnemy)) {
        const current = ref(candidate).get(battle);
        if (current !== undefined) {
            battle = syncColdSpeed(battle, current);
        }
    }

    return battle;
}

function triggerable(effect: ColdForEnemyEffect): boolean {
    return effect.lifecycle === "ACTIVE" && effect.componentOf === null && !effect.state.triggered;
}

function installDerivedFreeze(
    battle: BattleState,
    reference: Ref<ColdForEnemyEffect>,
): BattleState {
    const self = reference.get(battle);
    if (self?.lifecycle !== "ACTIVE" || !available(battle, reference)) {
        return battle;
    }

    const result = install(battle, self.ref.host, frozenForEnemy, {
        source: self.source,
        scopes: [reference],
        expiration: { type: "INFINITE" },
        resistable: true,
        durable: false,
        enabled: true,
    });
    const current = reference.get(result.state);
    if (current === undefined || current.lifecycle === "ENDING") {
        return result.state;
    }

    const next = { ...current.state, derivedFreeze: result.value };
    battle = setState(result.state, reference, next);

    // Interruption can disable the parent before the derived freeze Ref is published.
    if (current.lifecycle !== "ACTIVE" || !available(battle, reference)) {
        return live(battle, result.value) ? setEnabled(battle, result.value, false) : battle;
    }

    return syncColdSpeed(battle, { ...current, state: next });
}

export const coldForEnemy: ColdForEnemyDefinition = {
    id: "control/cold/for-enemy",
    group: null,
    initialize: () => ({ triggered: false, derivedFreeze: null, speedDebuff: null }),
    onEnable(battle, self) {
        if (live(battle, self.state.derivedFreeze)) {
            battle = setEnabled(battle, self.state.derivedFreeze, true);
        }

        const reference = ref(self);
        const current = reference.get(battle);
        if (current?.lifecycle !== "ACTIVE") {
            return battle;
        }

        battle = syncColdSpeed(battle, current);
        const refreshed = reference.get(battle);
        if (refreshed === undefined || !triggerable(refreshed)) {
            return battle;
        }

        const other = forHost(battle, current.ref.host)
            .filter(isColdForEnemy)
            .find((candidate) => candidate.ref !== reference && triggerable(candidate));
        if (other === undefined) {
            return battle;
        }

        // A reentrant interruption must not let a new Cold steal either trigger.
        const first = ref(other);
        battle = setState(battle, first, { ...other.state, triggered: true });
        battle = setState(battle, reference, { ...refreshed.state, triggered: true });
        battle = installDerivedFreeze(battle, first);

        return installDerivedFreeze(battle, reference);
    },
    onDisable(battle, self) {
        if (live(battle, self.state.speedDebuff)) {
            battle = remove(battle, self.state.speedDebuff, "SUPPRESSED");
        }

        return live(battle, self.state.derivedFreeze)
            ? setEnabled(battle, self.state.derivedFreeze, false)
            : battle;
    },
};

export function applyColdForEnemy(
    battle: BattleState,
    target: Ref<Unit>,
    source: Ref<Unit> | null,
    durationTicks: number,
): BattleState {
    return apply(battle, target, source, durationTicks, coldForEnemy);
}
