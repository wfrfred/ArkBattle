import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { barX } from "../trait.js";
const rate = "attack@atk_to_hp_recovery_ratio";

export const operatorId = "char_4134_cetsyr";

const x = "uniequip_002_cetsyr";

function resolveSkill({ id, level }: SelectedSkill) {
    const base = { id, sp: resolveSp(level, "TIME"), cost: level.cost };
    const board = level.blackboard;

    switch (id) {
        case "skchr_cetsyr_1":
            return {
                ...base,
                type: "S1",
                recovery: value(board, rate),
                cooldown: secondsToTicks(value(board, "talent_cool_down")),
            } as const;

        case "skchr_cetsyr_2":
            return {
                ...base,
                type: "S2",
                durationTicks: secondsToTicks(level.duration),
                count: value(board, "extra_cnt"),
                radius: value(board, "outside_radius"),
                speed: value(board, "dynamic_spd"),
                attack: value(board, "attack@atk"),
                scale: value(board, "atk_scale"),
                bindTicks: secondsToTicks(value(board, "unmoveable_duration")),
            } as const;

        case "skchr_cetsyr_3":
            if (!level.range) {
                throw new TypeError("missing Civilight Eterna skill range");
            }

            return {
                ...base,
                type: "S3",
                durationTicks: secondsToTicks(level.duration),
                range: level.range,
                recovery: value(board, rate),
                maxHp: value(board, "max_hp"),
                interval: secondsToTicks(value(board, "attack@cetsyr_s_3[cal_hp_ratio].interval")),
            } as const;

        default:
            throw new TypeError("unsupported Civilight Eterna skill");
    }
}

export type Parameters = ReturnType<typeof resolve>;

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, trait, talents, module } =
        resolveStandard(operatorId, configuration, tables, [x]);
    const dust = talents.find((t) => t.key === "1")?.blackboard;
    if (!dust) {
        throw new TypeError("missing Civilight Eterna dust");
    }

    const echo = talents.find((t) => t.key === "2");
    const root = talents.find((t) => t.key === "10_root");

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: resolveSkill(skill),
        recovery: value(trait, rate),
        dust: {
            count: value(dust, "cnt"),
            radius: value(dust, "range_radius"),
            speed: (value(dust, "dynamic_spd") * Math.PI) / 180,
            cooldown: secondsToTicks(value(dust, "cooldown")),
            durationTicks: secondsToTicks(value(dust, "talent_duration")),
            multiplier: value(dust, "attack@trait_mul"),
            heal: module && module.level >= 2 ? value(dust, "heal_scale") : null,
        },
        echo: echo ? value(echo.blackboard, "damage_resistance") : null,
        ensemble: root ? barX(root) : null,
    } as const;
}
