import type { State as BattleState } from "../../battle/state.js";
import { assertNonnegativeSafeInteger } from "../../common/assert.js";
import type { Ref } from "../../common/ref.js";
import { duration, forHost, install, type Definition } from "../../effect/index.js";
import { ref, type Unit } from "../../unit/index.js";
import * as layer from "../../unit/capability/layer/index.js";
import { shiftable, type Shiftable } from "../../unit/capability/shifting/index.js";
import { LEVITATE_ID, updateLayerControl, winningLayerControl } from "./layer-control.js";
import { immunity, anti, type AntiDefinition, type ImmunityDefinition } from "./rules.js";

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

export function applyLevitate(
    battle: BattleState,
    target: Ref<Unit>,
    source: Ref<Unit> | null,
    durationTicks: number,
): BattleState {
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
        return battle;
    }

    const effectiveTicks =
        shiftable.resolveMassLevel(battle, unit) > 3 ? durationTicks / 2 : durationTicks;

    return install(battle, ref(unit), levitate, {
        source,
        scopes: [],
        resistable: false,
        durable: false,
        expiration: duration(effectiveTicks),
        enabled: true,
    }).state;
}

export function isLevitated(battle: BattleState, host: Ref<Unit>): boolean {
    const unit = host.get(battle);

    return unit !== undefined && winningLayerControl(unit, LEVITATE_ID);
}

export const levitateImmunity: ImmunityDefinition = immunity("immunity/levitate", [levitate.id]);

export const levitateAnti: AntiDefinition = anti("anti/levitate", [levitate.id]);
