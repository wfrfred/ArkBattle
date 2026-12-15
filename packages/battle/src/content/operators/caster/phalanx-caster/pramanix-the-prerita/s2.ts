import { ref } from "../../../../../core/common/ref.js";
import { finish } from "../../../../../core/unit/capability/skill/index.js";
import { sustained } from "./mode.js";
import type { Parameters, S2 } from "./parameters.js";
import type { Snowfall } from "./snow.js";

export function createS2(trait: Parameters["trait"], snow: Snowfall, skill: S2) {
    return sustained(trait, snow, skill, 25, 21, {
        trigger: "AUTO",
        initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
        operations: { STOP: (battle, _host, self) => finish(battle, ref(self)) },
    });
}
