import { secondsToTicks, TICKS_PER_SECOND } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_4163_rosesa";

function resolveSkill({ id, level }: SelectedSkill) {
    const common = { id, cost: level.cost, sp: resolveSp(level, "TIME") };

    switch (id) {
        case "skchr_rosesa_1":
            return { ...common, type: "S1" as const, scale: value(level.blackboard, "heal_scale") };

        case "skchr_rosesa_2": {
            const ratio = 1 - value(level.blackboard, "attack@damage_scale");
            if (ratio < 0 || ratio > 1) {
                throw new RangeError("invalid damage delay ratio");
            }

            const intervalTicks = secondsToTicks(value(level.blackboard, "attack@interval"));
            const lossTicks = secondsToTicks(value(level.blackboard, "attack@final_duration"));
            if (intervalTicks <= 0 || lossTicks <= 0 || lossTicks % intervalTicks !== 0) {
                throw new RangeError("unsupported deferred damage schedule");
            }

            return {
                ...common,
                type: "S2" as const,
                durationTicks: secondsToTicks(level.duration),
                intervalDeltaTicks: value(level.blackboard, "base_attack_time") * TICKS_PER_SECOND,
                ratio,
                intervalTicks,
                lossTicks,
            };
        }

        default:
            throw new TypeError(`unsupported skill ${id} for ${operatorId}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, skill, module } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_rosesa"],
    );
    const talent = talents.find((candidate) => candidate.key === "1");
    if (talent === undefined) {
        throw new RangeError("missing healing talent");
    }

    const rangeId = talents.find((candidate) => candidate.key === "10")?.rangeId;
    if (module !== null && (rangeId === null || rangeId === undefined)) {
        throw new RangeError("RIN-X requires a range binding");
    }

    return {
        attributes,
        groupTags,
        position,
        range,
        rangeOverride:
            rangeId === null || rangeId === undefined ? null : parseRange(tables.ranges, rangeId),
        talent: {
            attack: value(talent.blackboard, "atk"),
            healingScale: value(talent.blackboard, "heal_scale"),
        },
        skill: resolveSkill(skill),
    };
}

export type Parameters = ReturnType<typeof resolve>;
