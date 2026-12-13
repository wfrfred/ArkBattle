import { isLive, revive } from "../rally-point.js";
import { createCast } from "./cast.js";
import type { Skill } from "./parameters.js";
import type { Pack } from "./summons/pack.js";

export function createS1(skill: Extract<Skill, { type: "S1" }>, pack: Pack) {
    return createCast("vigil/s1", skill, (battle, wolf) =>
        isLive(battle, wolf) ? pack.reinforce(battle, wolf) : revive(battle, wolf),
    );
}
