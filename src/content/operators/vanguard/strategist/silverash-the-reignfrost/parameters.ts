import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import { record } from "../../../../../data/json.js";
import type { Tables } from "../../../../../data/tables.js";
import { resolveAttributes } from "../../../common/parameters/attributes.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { parsePlacement, resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { resolveTalents } from "../../../common/parameters/talent.js";
import { selectTrust } from "../../../common/parameters/trust.js";

export const operatorId = "char_1045_svash2";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost, duration, range } = level;
    const base = { id, cost, sp: resolveSp(level, "TIME") };

    switch (id) {
        case "skchr_svash2_1":
            return {
                ...base,
                type: "S1" as const,
                eyeId: "token_10057_svash2_eagle1",
                dp: value(blackboard, "cost"),
                discount: value(blackboard, "svash2_s_1[deck].cost"),
                barrier: value(blackboard, "svash2_s_1[deck].shield"),
            };

        case "skchr_svash2_2":
            if (range === null) {
                throw new TypeError("missing SilverAsh S2 range");
            }

            return {
                ...base,
                type: "S2" as const,
                eyeId: "token_10057_svash2_eagle2",
                range,
                discount: value(blackboard, "cost"),
                scale: value(blackboard, "atk_scale"),
                coldTicks: secondsToTicks(value(blackboard, "cold")),
                targets: value(blackboard, "max_target"),
                layers: value(blackboard, "max_stack_cnt"),
            };

        case "skchr_svash2_3":
            if (range === null) {
                throw new TypeError("missing SilverAsh S3 range");
            }

            return {
                ...base,
                type: "S3" as const,
                eyeId: "token_10057_svash2_eagle3",
                range,
                durationTicks: secondsToTicks(duration),
                initial: value(blackboard, "svash2_s_3[start_cost].cost"),
                dp: value(blackboard, "svash2_s_3[cost].cost"),
                intervalTicks: secondsToTicks(value(blackboard, "svash2_s_3[cost].interval")),
                exchanges: value(blackboard, "change_cnt"),
                scale: value(blackboard, "bird_atk_scale"),
                fragile: value(blackboard, "damage_scale") - 1,
                fragileTicks: secondsToTicks(value(blackboard, "weak[limit]")),
            };

        default:
            throw new TypeError(`unsupported SilverAsh the Reignfrost skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const standard = resolveStandard(operatorId, configuration, tables, ["uniequip_002_svash2"]);
    const { attributes, groupTags, position, range, talents, module } = standard;
    const skill = resolveSkill(standard.skill);
    const token = record(tables.characters[skill.eyeId], "Eye of the Snowstorm");
    const eyeTalent = resolveTalents(token, configuration, null, "TOKEN").find(
        (t) => t.key === "1",
    );
    const opening = talents.find((t) => t.key === "1")?.blackboard;
    const pioneer = talents.find((t) => t.key === "2")?.blackboard;
    const first = talents.find((t) => t.key === "10_root");
    if (
        !opening ||
        !eyeTalent ||
        value(eyeTalent.blackboard, "cost_scale") !== 0 ||
        (module !== null && !first)
    ) {
        throw new TypeError("missing SilverAsh the Reignfrost talent");
    }

    const eye = resolveAttributes(
        token,
        { elite: configuration.elite, level: configuration.level, potential: 1 },
        selectTrust(tables.favor, 0),
        null,
    );

    return {
        attributes,
        groupTags,
        position,
        range,
        skill,
        eye: {
            id: skill.eyeId,
            position: parsePlacement(token.position),
            cost: value(eyeTalent.blackboard, "value"),
            cooldown: secondsToTicks(eye.redeployTime),
        },
        firstDiscount: first ? value(first.blackboard, "value") : null,
        opening: {
            sp: value(opening, "sp"),
            redeploy: value(opening, "respawn_time"),
            attack: opening.find((e) => e.key === "atk")?.value ?? 0,
            cap: opening.find((e) => e.key === "multiplier_max_offset")?.value ?? 0,
        },
        pioneer: pioneer
            ? {
                  defense: value(pioneer, "def"),
                  recovery: value(pioneer, "hp_recovery_per_sec_by_max_hp_ratio"),
                  delayTicks: secondsToTicks(value(pioneer, "interval")),
              }
            : null,
    };
}

export type Parameters = ReturnType<typeof resolve>;
