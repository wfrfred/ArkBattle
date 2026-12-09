import { ref } from "../../../../../core/common/ref.js";
import * as rng from "../../../../../core/battle/rng.js";
import { install } from "../../../../../core/effect/index.js";
import { bind } from "../../../../../core/effects/abnormal/index.js";
import type { Attachment } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Ethan } from "./unit.js";

export function bindAttachment(
    talent: NonNullable<Parameters["talent"]>,
    chance: (source: Ethan) => number = () => talent.chance,
): Attachment {
    return (battle, source, target) => {
        const { state: nextState, value: triggered } = rng.chance(
            battle,
            Math.min(1, chance(source)),
        );
        battle = nextState;

        return triggered
            ? install(battle, target, bind, {
                  source: ref(source),
                  scopes: [],
                  resistable: false,
                  durable: false,
                  expiration: { type: "DEADLINE", tick: battle.tick + talent.bindTicks },
                  enabled: true,
              }).state
            : battle;
    };
}
