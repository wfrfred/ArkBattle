import { value } from "../../../../../data/blackboard.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import { secondsToTicks, TICKS_PER_SECOND } from "../../../../../core/tick.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import type { Talent } from "../../../common/parameters/talent.js";
import { resolveToken } from "../token.js";

export const operatorId = "char_249_mlyss";

export const tokenId = "token_10030_mlyss_wtrman";

const moduleX = "uniequip_002_mlyss";
const moduleY = "uniequip_003_mlyss";
const moduleD = "uniequip_004_mlyss";

function schedule({ id, level }: SelectedSkill) {
    return {
        id,
        sp: resolveSp(level, "TIME"),
        cost: level.cost,
        durationTicks: secondsToTicks(level.duration),
    };
}

function selectSkill(skill: SelectedSkill, token: SelectedSkill, tables: Tables) {
    const bb = skill.level.blackboard;
    const common = { ...schedule(skill), attack: value(bb, "atk") };

    switch (skill.id) {
        case "skchr_mlyss_1":
            return {
                ...common,
                type: "S1",
                speed: value(bb, "attack_speed"),
                dp: value(bb, "mlyss_s_1[cost].cost"),
                interval: value(bb, "mlyss_s_1[cost].interval") * TICKS_PER_SECOND,
            } as const;

        case "skchr_mlyss_2":
            return {
                ...common,
                type: "S2",
                dp: value(bb, "cost"),
                shelter: value(bb, "damage_resistance"),
                recovery: value(bb, "hp_recovery_per_sec_by_max_hp_ratio"),
            } as const;

        case "skchr_mlyss_3":
            return {
                ...common,
                type: "S3",
                dp: value(bb, "cost"),
                interval: secondsToTicks(value(bb, "mlyss_s_3[token_melee_trigger].interval")),
                bind: secondsToTicks(value(bb, "mlyss_s_3[unmoveable].duration")),
                force: value(token.level.blackboard, "force"),
                pullArea: parseRange(tables.ranges, "x-4"),
            } as const;

        default:
            throw new TypeError("unsupported Muelsyse skill");
    }
}

function board(talents: readonly Talent[], key: string) {
    const talent = talents.find((talent) => talent.key === key);
    if (!talent) {
        throw new TypeError("missing Muelsyse talent " + key);
    }

    return talent.blackboard;
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const standard = resolveStandard(operatorId, configuration, tables, [
        moduleX,
        moduleY,
        moduleD,
    ]);
    const token = resolveToken(tokenId, configuration, tables, standard.module);
    const copy = board(token.talents, "1");
    const traits = board(token.talents, "2");
    const discount = standard.talents.find((talent) => talent.key === "2")?.blackboard;
    const module = configuration.module;
    const ownerExtra = standard.talents.find((talent) => talent.key === "11")?.blackboard;

    return {
        attributes: standard.attributes,
        position: standard.position,
        groupTags: standard.groupTags,
        range: standard.range,
        blockedScale: value(standard.trait, "atk_scale"),
        discount: discount
            ? { base: value(discount, "cost"), first: value(discount, "runtime_cost") }
            : null,
        erosion:
            module?.id === moduleD
                ? {
                      ratio: value(board(standard.talents, "10_root"), "ep_damage_ratio"),
                      burst: ownerExtra
                          ? {
                                scale: value(ownerExtra, "atk_scale"),
                                sp: value(ownerExtra, "sp"),
                            }
                          : null,
                  }
                : null,
        skill: selectSkill(standard.skill, token.skill, tables),
        flow: {
            attributes: token.attributes,
            position: token.position,
            range: token.range,
            window: schedule(token.skill),
            scale: value(copy, "scale"),
            block: value(copy, "block_cnt"),
            refresh: secondsToTicks(value(copy, "interval")),
            stealAttack: value(traits, "steal_atk"),
            attackLimit: value(traits, "steal_atk_max"),
            stealDefense: value(traits, "steal_def"),
            defenseLimit: value(traits, "steal_def_max"),
            split: value(traits, "mlyss_wtrman_t_2[range].max_stack_cnt"),
            lifetime: secondsToTicks(value(traits, "interval")),
            protection:
                module?.id === moduleX ? value(board(token.talents, "10"), "damage_scale") : null,
            firstSp:
                module?.id === moduleX && module.level >= 2
                    ? value(board(token.talents, "11"), "sp")
                    : 0,
            taunt: module?.id === moduleY ? value(board(token.talents, "10"), "taunt_level") : 0,
            copySp: module?.id === moduleY && ownerExtra ? value(ownerExtra, "sp") : 0,
            donorSp:
                module?.id === moduleY && module.level === 3
                    ? value(board(standard.talents, "12_root"), "sp_other")
                    : 0,
        },
    } as const;
}

export type Parameters = ReturnType<typeof resolve>;

export type Skill = Parameters["skill"];
