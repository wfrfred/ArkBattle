import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { resolve as resolveMerchant } from "../trait.js";

export const operatorId = "char_322_lmlee";

function resolveSkill({ id, level }: SelectedSkill) {
    const { cost, blackboard, range } = level;
    const base = { id, cost, sp: resolveSp(level, "TIME") };

    switch (id) {
        case "skchr_lmlee_1":
            return {
                ...base,
                type: "S1" as const,
                attack: value(blackboard, "atk"),
                dodge: value(blackboard, "prob"),
            };

        case "skchr_lmlee_2":
            return {
                ...base,
                type: "S2" as const,
                speed: value(blackboard, "attack_speed"),
                taunt: value(blackboard, "taunt_level"),
                durationTicks: secondsToTicks(value(blackboard, "paper_duration")),
                scale: value(blackboard, "default_atk_scale"),
                factor: value(blackboard, "factor_atk_scale"),
                limit: value(blackboard, "max_stack_cnt"),
            };

        case "skchr_lmlee_3":
            if (range === null) {
                throw new TypeError("Lee S3 requires an attack range");
            }

            return {
                ...base,
                type: "S3" as const,
                range,
                attack: value(blackboard, "atk"),
                defense: value(blackboard, "def"),
                taunt: value(blackboard, "taunt_level"),
                dodge: value(blackboard, "prob"),
                force: value(blackboard, "attack@force"),
            };

        default:
            throw new TypeError(`unsupported Lee skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_lmlee", "uniequip_003_lmlee"],
    );
    const duel = talents.find((entry) => entry.key === "1")?.blackboard;
    const charm = talents.find((entry) => entry.key === "2")?.blackboard;

    return {
        attributes,
        groupTags,
        position,
        range,
        trait: resolveMerchant(trait, talents),
        duel:
            duel === undefined
                ? null
                : {
                      speed: value(duel, "lmlee_t_1[self].attack_speed"),
                      enemySpeed: value(duel, "lmlee_t_1[enemy].attack_speed"),
                      count: value(duel, "cnt"),
                  },
        charm:
            charm === undefined
                ? null
                : {
                      cost: -value(charm, "extra_cost"),
                      stunTicks: secondsToTicks(value(charm, "stun")),
                  },
        skill: resolveSkill(skill),
    };
}

export type Parameters = ReturnType<typeof resolve>;
