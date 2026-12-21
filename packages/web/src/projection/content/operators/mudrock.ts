import { isContentEvent } from "arkbattle/core/battle/index.js";
import { ref } from "arkbattle/core/unit/index.js";
import { hasSkill } from "arkbattle/core/unit/capability/skill/index.js";
import {
    shieldConsumed,
    shieldRecharged,
} from "arkbattle/content/operators/defender/juggernaut/mudrock/event.js";
import { shelterEndsAtTick } from "arkbattle/content/operators/defender/juggernaut/mudrock/s3/index.js";
import { shieldLayers } from "arkbattle/content/operators/defender/juggernaut/mudrock/talent.js";
import type { PresentationModule } from "../../presentations.js";

export const skillEndsAtTick: NonNullable<PresentationModule["skillEndsAtTick"]> = (
    _battle,
    unit,
) => (hasSkill(unit) ? shelterEndsAtTick(unit.skill.activation) : undefined);

export const loopEffects: NonNullable<PresentationModule["loopEffects"]> = (battle, unit) => {
    const layers = shieldLayers(battle, ref(unit));

    return layers > 0 ? [`mudrok_buff_0${layers}_start`] : [];
};

export const event: NonNullable<PresentationModule["event"]> = (event, anchor) => {
    if (isContentEvent(event, shieldRecharged) || isContentEvent(event, shieldConsumed)) {
        const { unit, position } = event.payload;
        return {
            type: "UNIT_EFFECT",
            effect: event.key === shieldRecharged ? "mudrok_buff_01_begin" : "mudrok_buff_01_hit",
            target: anchor(unit, position),
        };
    }

    return undefined;
};
