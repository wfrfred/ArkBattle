import { launch, ordinary } from "./dust.js";
import type { Parameters } from "./parameters.js";
import type { Song } from "../trait.js";

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    dust: Parameters["dust"],
): Song {
    return {
        trigger: "AUTO",
        startup: null,
        ignoreRestrictions: [],
        cost: skill.cost,
        requirement: skill.cost,
        initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
        onStart: (battle, host) =>
            launch(battle, host, dust, { ...ordinary(dust), type: "S1", cooldown: skill.cooldown }),
        onEnd: (battle, host) => launch(battle, host, dust, ordinary(dust)),
    };
}
