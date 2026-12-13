import { secondsToTicks } from "../../../../../core/tick.js";
import { value, type Blackboard } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard, parsePlacement } from "../../../common/parameters/resolve.js";
import { resolveSp, selectSkill, type SelectedSkill } from "../../../common/parameters/skill.js";
import { record } from "../../../../../data/json.js";
import { resolveAttributes } from "../../../common/parameters/attributes.js";
import { selectRange } from "../../../common/parameters/range.js";
import { selectTrust } from "../../../common/parameters/trust.js";
import { resolveTalents } from "../../../common/parameters/talent.js";

export const operatorId = "char_1031_slent2";

export const tokenId = "token_10029_slent2_protrb";

function shelter(board: Blackboard) {
    return {
        base: value(board, "damage_resistance_base"),
        step: value(board, "resistance_scale"),
        interval: value(board, "hp_ratio"),
        floor: value(board, "min_hp_ratio"),
    };
}

export type Shelter = ReturnType<typeof shelter>;

function nightlight(configuration: Configuration & SkillSelection, tables: Tables) {
    const token = record(tables.characters[tokenId], "nightlight");
    const { id, level } = selectSkill(token, tables, configuration);
    if (id !== "sktok_slent2_protrb") {
        throw new TypeError("unsupported Nightlight passive");
    }

    const talent = resolveTalents(token, configuration, null, "TOKEN").find((t) => t.key === "1")!;

    return {
        attributes: resolveAttributes(
            token,
            { elite: configuration.elite, level: configuration.level, potential: 1 },
            selectTrust(tables.favor, 0),
            null,
        ),
        position: parsePlacement(token.position),
        passive: { id, sp: resolveSp(level, null) },
        range: selectRange(token, tables.ranges, configuration.elite),
        shelter: shelter(talent.blackboard),
        scale: value(level.blackboard, "damage_resistance_scale"),
    };
}

export type Nightlight = ReturnType<typeof nightlight>;

function skill(
    { id, level }: SelectedSkill,
    configuration: Configuration & SkillSelection,
    tables: Tables,
) {
    const base = {
        id,
        sp: resolveSp(level, "TIME"),
        cost: level.cost,
        durationTicks: secondsToTicks(level.duration),
    };
    const b = level.blackboard;

    switch (id) {
        case "skchr_slent2_1":
            return { ...base, type: "S1" as const, attack: value(b, "atk") };

        case "skchr_slent2_2":
            return {
                ...base,
                type: "S2" as const,
                speed: value(b, "attack_speed"),
                nightlight: nightlight(configuration, tables),
            };

        case "skchr_slent2_3":
            return {
                ...base,
                type: "S3" as const,
                attack: value(b, "atk"),
                scale: value(b, "talent_scale"),
                undeadTicks: secondsToTicks(value(b, "grave_duration")),
                uses: value(b, "skill_max_trigger_time"),
            };

        default:
            throw new TypeError(`unsupported skill ${id} for ${operatorId}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const {
        attributes,
        position,
        range,
        groupTags,
        trait,
        talents,
        skill: selected,
    } = resolveStandard(operatorId, configuration, tables, [
        "uniequip_002_slent2",
        "uniequip_003_slent2",
    ]);
    const board = (key: string) => talents.find((t) => t.key === key)?.blackboard;
    const protection = board("1"),
        recovery = board("2"),
        hp = board("20_root"),
        barrier = board("11_root");

    return {
        attributes,
        position,
        range,
        groupTags,
        healScale: value(trait, "heal_scale"),
        limit: trait.find((t) => t.key === "attack@max_target")?.value ?? 1,
        shelter: protection ? shelter(protection) : null,
        recovery: recovery
            ? {
                  threshold: value(recovery, "hp_ratio"),
                  ratio: value(recovery, "atk_to_hp_recovery_ratio"),
                  maxHp: hp ? value(hp, "max_hp") : 0,
              }
            : null,
        barrier: barrier
            ? { threshold: value(barrier, "hp_ratio"), ratio: value(barrier, "scale") }
            : null,
        skill: skill(selected, configuration, tables),
    };
}

export type Parameters = ReturnType<typeof resolve>;
