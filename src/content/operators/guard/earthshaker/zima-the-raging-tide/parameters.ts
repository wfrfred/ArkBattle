import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { resolveTrait } from "../attack.js";

export const operatorId = "char_1051_headb2";

const hmrX = "uniequip_002_headb2";

function resolveSkill({ id, level }: SelectedSkill, tables: Tables) {
    const base = { id, sp: resolveSp(level, "TIME"), cost: level.cost };
    const read = (key: string) => value(level.blackboard, key);

    switch (id) {
        case "skchr_headb2_1":
            return {
                ...base,
                type: "S1" as const,
                durationTicks: secondsToTicks(level.duration),
                attack: read("atk"),
                speed: read("attack_speed"),
            };

        case "skchr_headb2_2":
            if (level.range === null) {
                throw new TypeError("Zima S2 requires an attack range");
            }

            return {
                ...base,
                type: "S2" as const,
                durationTicks: secondsToTicks(level.duration),
                range: level.range,
                first: { attack: read("atk"), defense: read("def") },
                second: {
                    attack: read("headb2_s_2[second].atk"),
                    defense: read("headb2_s_2[second].def"),
                },
                spPerHighland: read("sp_per_highland"),
            };

        case "skchr_headb2_3":
            return {
                ...base,
                type: "S3" as const,
                range: parseRange(tables.ranges, "1-5"),
                attack: read("atk_base"),
                step: read("atk_step"),
                scale: read("atk_scale"),
                highlandScale: read("splash_atk_scale_bonus"),
                bindTicks: secondsToTicks(read("unmovable")),
            };

        default:
            throw new TypeError(`unsupported Zima the Raging Tide skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, position, groupTags, range, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        [hmrX],
    );
    const fury = talents.find((t) => t.key === "1")?.blackboard;
    const tide = talents.find((t) => t.key === "2")?.blackboard;

    return {
        attributes,
        position,
        groupTags,
        range,
        skill: resolveSkill(skill, tables),
        trait: resolveTrait(trait, configuration.module?.id === hmrX),
        fury:
            fury === undefined
                ? null
                : {
                      damageScale: value(fury, "damage_scale"),
                      scale: value(fury, "attack@splash_atk_scale"),
                      slowTicks: secondsToTicks(value(fury, "attack@sluggish")),
                      range: parseRange(tables.ranges, "x-5"),
                  },
        tide:
            tide === undefined
                ? null
                : {
                      attack: value(tide, "atk"),
                      defense: value(tide, "def"),
                      studentScale: value(tide, "scale_bonus"),
                  },
    };
}

export type Parameters = ReturnType<typeof resolve>;
