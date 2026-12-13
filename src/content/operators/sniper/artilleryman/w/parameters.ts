import { secondsToTicks } from "../../../../../core/tick.js";
import type { Tables } from "../../../../../data/tables.js";
import { value } from "../../../../../data/blackboard.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp } from "../../../common/parameters/skill.js";
import * as mine from "./summons/parameters.js";

export const operatorId = "char_113_cqbw";

const x = "uniequip_002_cqbw";
const y = "uniequip_003_cqbw";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, range, position, groupTags, talents, skill, trait, module } =
        resolveStandard(operatorId, configuration, tables, [x, y]);
    const ambush = talents.find((t) => t.key === "1")?.blackboard;
    const damage = talents.find((t) => t.key === "2")?.blackboard;
    const growth = talents.find((t) => t.key === "21")?.blackboard;
    const { id, level } = skill;
    const base = { id, sp: resolveSp(level, "TIME"), cost: level.cost };

    function selected() {
        switch (id) {
            case "skchr_cqbw_2":
                return {
                    ...base,
                    type: "S2" as const,
                    mine: mine.resolve(configuration, tables, module),
                };

            case "skchr_cqbw_1":
            case "skchr_cqbw_3": {
                const blast = {
                    ...base,
                    scale: value(level.blackboard, "atk_scale"),
                    stunTicks: secondsToTicks(value(level.blackboard, "stun")),
                };

                return id === "skchr_cqbw_1"
                    ? { ...blast, type: "S1" as const }
                    : {
                          ...blast,
                          type: "S3" as const,
                          count: value(level.blackboard, "max_target"),
                      };
            }

            default:
                throw new TypeError(`unsupported skill ${id} for ${operatorId}`);
        }
    }

    return {
        attributes,
        range,
        position,
        groupTags,
        skill: selected(),
        ambush:
            ambush === undefined
                ? null
                : {
                      delay: secondsToTicks(value(ambush, "interval")),
                      chance: value(ambush, "prob"),
                      taunt: value(ambush, "taunt_level"),
                  },
        stunScale: damage === undefined ? null : value(damage, "damage_scale"),
        killSp: damage?.find((entry) => entry.key === "sp")?.value ?? 0,
        blockedScale: configuration.module?.id === x ? value(trait, "atk_scale") : 1,
        penetration: configuration.module?.id === y ? value(trait, "def_penetrate_fixed") : 0,
        growth:
            growth === undefined
                ? null
                : { attack: value(growth, "atk"), limit: value(growth, "max_stack_cnt") },
    };
}

export type Parameters = ReturnType<typeof resolve>;
