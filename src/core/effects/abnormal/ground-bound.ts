import type { State as BattleState } from "../../battle/state.js";
import type { Ref } from "../../common/ref.js";
import type { Definition } from "../../effect/index.js";
import type { Unit } from "../../unit/index.js";
import type { Layer } from "../../unit/capability/layer/index.js";
import { GROUND_BOUND_ID, updateLayerControl, winningLayerControl } from "./layer-control.js";
import { immunity, anti, type AntiDefinition, type ImmunityDefinition } from "./rules.js";

export type GroundBoundDefinition = Definition<object, Unit & Layer>;

export const groundBound: GroundBoundDefinition = {
    id: GROUND_BOUND_ID,
    group: null,
    initialize: () => ({}),
    onEnable: (battle, self) => updateLayerControl(battle, self, GROUND_BOUND_ID, true),
    onDisable: (battle, self) => updateLayerControl(battle, self, GROUND_BOUND_ID, false),
};

export function isGroundBound(battle: BattleState, host: Ref<Unit>): boolean {
    const unit = host.get(battle);

    return unit !== undefined && winningLayerControl(unit, GROUND_BOUND_ID);
}

export const groundBoundImmunity: ImmunityDefinition = immunity("immunity/ground-bound", [
    groundBound.id,
]);

export const groundBoundAnti: AntiDefinition = anti("anti/ground-bound", [groundBound.id]);
