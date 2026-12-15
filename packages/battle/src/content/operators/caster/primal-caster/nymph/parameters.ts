import { secondsToTicks, TICKS_PER_SECOND } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_4146_nymph";

const x = "uniequip_002_nymph";
const y = "uniequip_003_nymph";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost, duration, range } = level;
    const base = { id, cost, sp: resolveSp(level, "TIME") };

    switch (id) {
        case "skchr_nymph_1":
            return {
                ...base,
                type: "S1" as const,
                durationTicks: secondsToTicks(duration),
                attack: value(blackboard, "atk"),
                epRatio: value(blackboard, "attack@ep_damage_ratio"),
                elementalScale: value(blackboard, "attack@extra_ep_damage_scale"),
            };

        case "skchr_nymph_2":
            return {
                ...base,
                type: "S2" as const,
                scale: value(blackboard, "atk_scale"),
                epRatio: value(blackboard, "ep_damage_ratio"),
                fearTicks: secondsToTicks(value(blackboard, "fear")),
                elementalScale: value(blackboard, "element_atk_scale"),
                radius: value(blackboard, "projectile_range"),
            };

        case "skchr_nymph_3":
            if (range === null) {
                throw new RangeError(`missing range for ${id}`);
            }

            return {
                ...base,
                type: "S3" as const,
                durationTicks: secondsToTicks(duration),
                range,
                attack: value(blackboard, "atk"),
                speed: value(blackboard, "attack_speed"),
                maxTargets: value(blackboard, "attack@max_target"),
                artsScale: value(blackboard, "attack@magic_atk_scale"),
                elementalScale: value(blackboard, "attack@split_atk_scale"),
            };

        default:
            throw new RangeError(`unsupported Nymph skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, trait, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        [x, y],
    );
    const board = (key: string) => talents.find((t) => t.key === key)?.blackboard;
    const soul = board("1");
    const key = board("2");
    const { module } = configuration;
    const enhancedY = module?.id === y && module.level >= 2;
    const enhancedX = module?.id === x && module.level >= 2;

    return {
        attributes,
        groupTags,
        position,
        range,
        burstScale: module?.id === x ? value(trait, "damage_scale") : 1,
        spRecovery: module?.id === y ? value(board("10_root")!, "sp_recovery_per_sec") : 0,
        soul:
            soul === undefined
                ? null
                : {
                      scale: value(
                          soul,
                          enhancedY
                              ? "nymph_t_1[ep_damage].element_atk_scale"
                              : "element_atk_scale",
                      ),
                      intervalTicks: enhancedY
                          ? secondsToTicks(value(soul, "nymph_t_1[ep_damage].interval"))
                          : TICKS_PER_SECOND,
                      parent: enhancedY ? ("nymph_e_003_t_1" as const) : ("nymph_t_1" as const),
                  },
        key:
            key === undefined
                ? null
                : {
                      attack: value(key, "atk"),
                      limit: value(key, "max_stack_cnt"),
                      global: enhancedX
                          ? {
                                speed: value(key, "attack_speed"),
                                threshold: value(key, "stack_cnt_check"),
                            }
                          : null,
                  },
        skill: resolveSkill(skill),
    };
}

export type Parameters = ReturnType<typeof resolve>;
