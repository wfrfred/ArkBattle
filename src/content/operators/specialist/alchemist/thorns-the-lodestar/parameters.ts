import { secondsToTicks } from "../../../../../core/tick.js";
import { value, type Blackboard } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_1039_thorn2";

function progression(board: Blackboard, key: string) {
    return {
        base: value(board, key),
        step: value(board, key + "_per_interval"),
        limit: value(board, "max_" + key),
    };
}

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard: b, cost } = level;
    const common = {
        id,
        cost,
        sp: resolveSp(level, "TIME"),
        durationTicks: secondsToTicks(value(b, "projectile_delay_time")),
    };

    switch (id) {
        case "skchr_thorn2_1":
            return {
                ...common,
                type: "S1" as const,
                defense: value(b, "def"),
                recovery: value(b, "hp_recovery_per_sec_ratio"),
            };

        case "skchr_thorn2_2":
            return {
                ...common,
                type: "S2" as const,
                radius: value(b, "projectile_range"),
                growth: value(b, "value"),
                speed: value(b, "projectile_move_speed"),
                movementTicks: secondsToTicks(value(b, "remaining_time")),
                damageScale: value(b, "atk_scale"),
                recovery: value(b, "hp_recovery_per_sec_ratio_chr"),
                healScale: value(b, "heal_scale"),
                speedScale: 1 + value(b, "hp_recovery_per_sec"),
                ratioScale: 1 + value(b, "hp_recovery_per_sec_by_max_hp_ratio"),
            };

        case "skchr_thorn2_3":
            return {
                ...common,
                type: "S3" as const,
                count: value(b, "max_target_token"),
                intervalTicks: secondsToTicks(value(b, "interval")),
                maxStacks: value(b, "max_stack_cnt"),
                power: progression(b, "atk_scale"),
                attack: progression(b, "atk"),
                defense: progression(b, "def"),
                resistance: progression(b, "magic_resistance"),
            };

        default:
            throw new TypeError(`unsupported skill ${id} for ${operatorId}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_thorn2", "uniequip_003_thorn2"],
    );
    const first = talents.find((t) => t.key === "1")!.blackboard;
    const second = talents.find((t) => t.key === "2")?.blackboard;
    const recovery = talents.find((t) => t.key === "10");
    const selected = resolveSkill(skill);

    return {
        attributes,
        groupTags,
        position,
        range,
        rangeOverride: skill.level.range,
        skill: selected,
        attackBonus: value(first, "atk"),
        extensionTicks: secondsToTicks(value(first, "projectile_extend")),
        roads:
            second === undefined
                ? null
                : {
                      length: value(second, "cnt"),
                      ally: value(second, "attack_speed_ally"),
                      enemy: value(second, "attack_speed_enemy"),
                      allyExtra: value(second, "attack_speed_ally_extra"),
                      enemyExtra: value(second, "attack_speed_enemy_extra"),
                  },
        moduleRecovery:
            recovery === undefined ? null : value(recovery.blackboard, "sp_recovery_per_sec"),
        cacheScale: trait.find((entry) => entry.key === "atk_up")?.value ?? 1,
        anchorId: talents.some((t) => t.key === "10_root")
            ? "projectile_chr_thorn2_e003_" + selected.type.toLowerCase()
            : null,
    };
}

export type Parameters = ReturnType<typeof resolve>;
