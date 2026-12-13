import { ref } from "../../../../../core/common/ref.js";
import { install } from "../../../../../core/effect/index.js";
import { attack, defense } from "../sampling.js";
import { initial, type Song } from "../trait.js";
import type { Parameters } from "./parameters.js";
import { resonant } from "./summons/card.js";
import { end, resonate } from "./talent.js";

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    reduction: number | null,
): Song {
    return {
        trigger: "AUTO",
        startup: null,
        ignoreRestrictions: [],
        cost: skill.cost,
        requirement: skill.cost,
        initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
        onStart(battle, host, self) {
            battle = resonate(battle, host, ref(self), skill.recovery, reduction);
            const applied = initial(host, [ref(self)]);
            battle = install(battle, host, attack(host, resonant, skill.attack), applied).state;

            return install(battle, host, defense(host, resonant, skill.defense), applied).state;
        },
        onEnd: end,
    };
}
