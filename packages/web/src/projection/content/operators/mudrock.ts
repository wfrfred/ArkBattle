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

export const register: NonNullable<PresentationModule["register"]> = (on) => {
    on(shieldRecharged, ({ unit, position }, output) => {
        output.effect(unit, position, "mudrok_buff_01_begin");
    });
    on(shieldConsumed, ({ unit, position }, output) => {
        output.effect(unit, position, "mudrok_buff_01_hit");
    });
};
