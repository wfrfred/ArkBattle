import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { resolveTrait } from "../attack.js";

export const operatorId = "char_4058_pepe";

const hmrX = "uniequip_002_pepe";
const raAlpha = "uniequip_003_pepe";

function resolveSkill({ id, level }: SelectedSkill) {
    const base = { id, sp: resolveSp(level, "TIME"), cost: level.cost };
    const read = (key: string) => value(level.blackboard, key);

    switch (id) {
        case "skchr_pepe_1":
            return { ...base, type: "S1" as const, scale: read("atk_scale") };

        case "skchr_pepe_2":
            if (level.range === null) {
                throw new TypeError("Pepe S2 requires an attack range");
            }

            return {
                ...base,
                type: "S2" as const,
                durationTicks: secondsToTicks(level.duration),
                range: level.range,
                attack: read("atk"),
                speed: read("attack_speed"),
                extraSpeed: read("attack_speed_extra"),
                limit: read("max_stack_cnt"),
            };

        case "skchr_pepe_3":
            return {
                ...base,
                type: "S3" as const,
                durationTicks: secondsToTicks(level.duration),
                attack: read("atk"),
                intervalTicks: secondsToTicks(read("base_attack_time")),
                step: read("attack@atk"),
                extension: read("attack@ability_range_forward_extend"),
                limit: read("attack@max_stack_cnt"),
                stunTicks: secondsToTicks(read("attack@stun")),
                mainStunTicks: secondsToTicks(read("attack@stun_main")),
            };

        default:
            throw new TypeError(`unsupported Pepe skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, position, groupTags, range, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        [hmrX, raAlpha],
    );
    const legacy = talents.find((t) => t.key === "1")?.blackboard;
    const lotus = talents.find((t) => t.key === "2")?.blackboard;

    return {
        attributes,
        position,
        groupTags,
        range,
        skill: resolveSkill(skill),
        trait: resolveTrait(trait, configuration.module?.id === hmrX),
        legacy:
            legacy === undefined
                ? null
                : { sp: value(legacy, "sp"), limit: value(legacy, "max_sp") },
        lotus: lotus === undefined ? null : value(lotus, "atk"),
    };
}

export type Parameters = ReturnType<typeof resolve>;
