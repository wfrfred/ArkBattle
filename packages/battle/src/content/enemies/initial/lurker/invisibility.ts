import { sourceOutput } from "../../../../core/battle/resource/hp/damage/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { createInvisibility } from "../../mechanics/invisibility.js";

const cloak = createInvisibility(secondsToTicks(3));

export const invisibility = cloak.hooks.set(sourceOutput, {
    id: "lurker/reveal",
    priority: 0,
    invoke(battle, { request }, amount) {
        return {
            state: request.source === null ? battle : cloak.reveal(battle, request.source),
            value: amount,
        };
    },
});
