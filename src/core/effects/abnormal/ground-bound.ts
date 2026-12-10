import type { Definition } from "../../effect/index.js";
import type { Unit } from "../../unit/index.js";
import type { Layer } from "../../unit/capability/layer/index.js";
import { GROUND_BOUND_ID, updateLayerControl } from "./layer-control.js";
import { immunity, anti } from "./rules.js";

export const groundBound: Definition<object, Unit & Layer> = {
    id: GROUND_BOUND_ID,
    group: null,
    initialize: () => ({}),
    onEnable: (battle, self) => updateLayerControl(battle, self, GROUND_BOUND_ID, true),
    onDisable: (battle, self) => updateLayerControl(battle, self, GROUND_BOUND_ID, false),
};

export const groundBoundImmunity = immunity("immunity/ground-bound", [groundBound.id]);

export const groundBoundAnti = anti("anti/ground-bound", [groundBound.id]);
