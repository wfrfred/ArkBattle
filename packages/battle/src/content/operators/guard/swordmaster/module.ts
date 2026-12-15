import {
    sourceOutput,
    createRequest,
    type RequestInput,
    type Request,
} from "../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { Hooks } from "../../../../core/hook.js";
import { entered, ref, update } from "../../../../core/unit/index.js";
import {
    hasOffense,
    setPenetrationContribution,
} from "../../../../core/unit/capability/offense/index.js";
import { hasSkill } from "../../../../core/unit/capability/skill/index.js";
import { value, type Blackboard } from "../../../../data/blackboard.js";

const skillFamily = Symbol("swordmaster/skill-family");

export type SkillFamily = "SKILL" | "DURING_SKILL";

export function skillRequest(input: RequestInput, family: SkillFamily): Request {
    const request = { ...createRequest(input), [skillFamily]: family };

    return request;
}

export function resolveModule(trait: Blackboard) {
    if (trait.some((entry) => entry.key === "damage_scale")) {
        return { type: "X" as const, scale: value(trait, "damage_scale") };
    }
    if (trait.some((entry) => entry.key === "def_penetrate_fixed")) {
        return { type: "Y" as const, penetration: value(trait, "def_penetrate_fixed") };
    }

    return null;
}

export function moduleHooks(module: ReturnType<typeof resolveModule>) {
    if (module === null) {
        return Hooks.empty();
    }
    if (module.type === "X") {
        return Hooks.empty().set(sourceOutput, {
            id: "swordmaster/skill-damage",
            priority: 0,
            accepts(battle, { request }) {
                if (!(skillFamily in request)) {
                    return false;
                }
                if (request[skillFamily] === "SKILL") {
                    return true;
                }

                const source = request.source?.get(battle);

                return (
                    source !== undefined &&
                    hasSkill(source) &&
                    source.skill.activation?.lifecycle === "ACTIVE"
                );
            },
            invoke: (battle, _context, amount) => ({ state: battle, value: amount * module.scale }),
        });
    }

    const id = "swordmaster/penetration";
    const bonus = setPenetrationContribution("PHYSICAL", "fixed", {
        id,
        group: null,
        value: [modifier({ addition: module.penetration })],
    });

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke: (battle, self) => ({
            state: hasOffense(self) ? update(battle, ref(self), bonus) : battle,
            value: undefined,
        }),
    });
}
