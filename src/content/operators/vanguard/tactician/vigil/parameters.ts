import { value, type Blackboard } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import { secondsToTicks, TICKS_PER_SECOND } from "../../../../../core/tick.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import type { Talent } from "../../../common/parameters/talent.js";
import { resolveToken } from "../token.js";

export const operatorId = "char_427_vigil";

export const tokenId = "token_10028_vigil_wolf";

const moduleX = "uniequip_002_vigil";
const moduleY = "uniequip_003_vigil";

function selectSkill({ id, level }: SelectedSkill, token: SelectedSkill) {
    const bb = level.blackboard;
    const common = { id, sp: resolveSp(level, "TIME"), cost: level.cost, dp: value(bb, "cost") };

    switch (id) {
        case "skchr_vigil_1":
            return { ...common, type: "S1" } as const;

        case "skchr_vigil_2":
            return {
                ...common,
                type: "S2",
                attackScale: value(bb, "vigil_wolf_s_2.atk_scale"),
                healRatio: value(bb, "vigil_wolf_s_2.hp_ratio"),
                killDp: value(bb, "vigil_wolf_s_2.cost"),
            } as const;

        case "skchr_vigil_3":
            return {
                ...common,
                type: "S3",
                durationTicks: secondsToTicks(level.duration),
                intervalTicks: value(bb, "interval") * TICKS_PER_SECOND,
                artsScale: value(bb, "attack@vigil_s_3.atk_scale"),
                wolfArtsScale: value(token.level.blackboard, "attack@vigil_wolf_s_3.atk_scale"),
            } as const;

        default:
            throw new TypeError("unsupported Vigil skill");
    }
}

function board(talents: readonly Talent[], key: string) {
    const talent = talents.find((item) => item.key === key);
    if (!talent) {
        throw new TypeError("missing Vigil talent " + key);
    }

    return talent.blackboard;
}

function instincts(talents: readonly Talent[], theft: Blackboard | null) {
    const talent = talents.find((t) => t.key === "2");
    if (!talent) {
        return null;
    }

    return {
        penetration: value(talent.blackboard, "def_penetrate_fixed"),
        steal: theft
            ? { amount: value(theft, "vigil_def"), limit: value(theft, "vigil_def_max") }
            : null,
    };
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const standard = resolveStandard(operatorId, configuration, tables, [moduleX, moduleY]);
    const token = resolveToken(tokenId, configuration, tables, standard.module);
    const pack = board(token.talents, "1");
    const module = configuration.module;
    const protection = module?.id === moduleX ? board(token.talents, "10") : null;
    const enhanced = module?.id === moduleX && module.level >= 2;
    const steal = module?.id === moduleY && module.level >= 2;

    return {
        attributes: standard.attributes,
        position: standard.position,
        groupTags: standard.groupTags,
        range: standard.range,
        blockedScale: value(standard.trait, "atk_scale"),
        instincts: instincts(standard.talents, steal ? board(standard.talents, "11_root") : null),
        skill: selectSkill(standard.skill, token.skill),
        wolf: {
            attributes: token.attributes,
            position: token.position,
            range: token.range,
            initial: enhanced ? 3 : 2,
            maximum: 1 + value(pack, "vigil_wolf_t_1_enhance[trigger].max_stack_cnt"),
            block: value(pack, "block_cnt"),
            intervalTicks: secondsToTicks(value(pack, "interval")),
            protection: protection ? value(protection, "damage_scale") : null,
            taunt: module?.id === moduleY ? value(board(token.talents, "10"), "taunt_level") : 0,
            dodge:
                enhanced && protection
                    ? {
                          chance: value(protection, "prob"),
                          ticks: secondsToTicks(value(protection, "evade_duration")),
                      }
                    : null,
            instincts: instincts(token.talents, steal ? board(token.talents, "11") : null),
        },
    } as const;
}

export type Parameters = ReturnType<typeof resolve>;

export type Skill = Parameters["skill"];
