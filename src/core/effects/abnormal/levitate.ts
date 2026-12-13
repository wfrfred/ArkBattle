import type { Result, State as BattleState } from "../../battle/state.js";
import { assertNonnegativeSafeInteger } from "../../common/assert.js";
import type { Ref } from "../../common/ref.js";
import {
    composeEffect,
    duration,
    forHost,
    install,
    type Definition,
    type Effect,
} from "../../effect/index.js";
import { ref, type Unit } from "../../unit/index.js";
import * as layer from "../../unit/capability/layer/index.js";
import { shiftable, type Shiftable } from "../../unit/capability/shifting/index.js";
import {
    GROUND_BOUND_ID,
    LEVITATE_ID,
    updateLayerControl,
    winningLayerControl,
} from "./layer-control.js";
import {
    anti,
    hasEffectiveEffect,
    hasImmunity,
    immunity,
    type AntiDefinition,
    type ImmunityDefinition,
} from "./rules.js";

export type LevitateHost = Unit & layer.Layer & Shiftable;

export { levitateRestriction } from "./layer-control.js";

export type LevitateDefinition = Definition<object, LevitateHost>;

export const levitate: LevitateDefinition = {
    id: LEVITATE_ID,
    group: null,
    initialize: () => ({}),
    onEnable: (battle, self) => updateLayerControl(battle, self, LEVITATE_ID, true),
    onDisable: (battle, self) => updateLayerControl(battle, self, LEVITATE_ID, false),
};

const forceLevitateFlag: LevitateDefinition = {
    id: "control/force-levitate/flag",
    group: null,
    initialize: () => ({}),
};

const forceLevitateRoot: LevitateDefinition = {
    id: "control/force-levitate",
    group: null,
    initialize: () => ({}),
};

const forceLevitate = composeEffect(forceLevitateRoot, [forceLevitateFlag, levitate]);

export function applyLevitate(
    battle: BattleState,
    target: Ref<Unit>,
    source: Ref<Unit> | null,
    durationTicks: number,
): BattleState {
    return installLevitate(battle, target, source, durationTicks).state;
}

export function installLevitate(
    battle: BattleState,
    target: Ref<Unit>,
    source: Ref<Unit> | null,
    durationTicks: number,
): Result<Ref<Effect<object, LevitateHost>> | null> {
    assertNonnegativeSafeInteger(durationTicks, "levitate duration ticks");

    const unit = target.get(battle);
    if (
        durationTicks === 0 ||
        unit?.lifecycle !== "ACTIVE" ||
        !layer.hasLayer(unit) ||
        layer.resolveType(unit) !== "GROUND" ||
        !shiftable.hasShiftable(unit) ||
        forHost(battle, target).some(
            (effect) => effect.definition.id === levitate.id && effect.lifecycle !== "ENDING",
        )
    ) {
        return { state: battle, value: null };
    }

    return installWithMass(battle, unit, source, durationTicks, levitate);
}

export function applyForceLevitate(
    battle: BattleState,
    target: Ref<Unit>,
    source: Ref<Unit> | null,
    durationTicks: number,
): BattleState {
    assertNonnegativeSafeInteger(durationTicks, "force levitate duration ticks");

    const unit = target.get(battle);
    if (
        durationTicks === 0 ||
        unit?.lifecycle !== "ACTIVE" ||
        !layer.hasLayer(unit) ||
        !shiftable.hasShiftable(unit) ||
        (originalLayer(unit) !== "GROUND" &&
            !hasEffectiveEffect(battle, target, { id: GROUND_BOUND_ID })) ||
        hasImmunity(battle, target, levitateImmunity)
    ) {
        return battle;
    }

    return installWithMass(battle, unit, source, durationTicks, forceLevitate).state;
}

function originalLayer(unit: layer.Layer): layer.Type {
    const contributions = unit.layer.contributions.filter(
        ({ id }) => id !== LEVITATE_ID && id !== GROUND_BOUND_ID,
    );

    return layer.resolveType({ definition: unit.definition, layer: { contributions } });
}

function installWithMass(
    battle: BattleState,
    target: LevitateHost,
    source: Ref<Unit> | null,
    durationTicks: number,
    definition: LevitateDefinition,
) {
    const effectiveTicks =
        shiftable.resolveMassLevel(battle, target) > 3 ? durationTicks / 2 : durationTicks;

    return install(battle, ref(target), definition, {
        source,
        scopes: [],
        resistable: false,
        durable: false,
        expiration: duration(effectiveTicks),
        enabled: true,
    });
}

export function hasEffectiveLevitate(battle: BattleState, host: Ref<Unit>): boolean {
    return (
        hasEffectiveEffect(battle, host, levitate) ||
        hasEffectiveEffect(battle, host, forceLevitateFlag)
    );
}

export function isLevitated(battle: BattleState, host: Ref<Unit>): boolean {
    const unit = host.get(battle);

    return unit !== undefined && winningLayerControl(unit, LEVITATE_ID);
}

export const levitateImmunity: ImmunityDefinition = immunity("immunity/levitate", [levitate.id]);

export const levitateAnti: AntiDefinition = anti("anti/levitate", [levitate.id]);
