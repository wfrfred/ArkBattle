import type { TilePosition } from "../../../../../core/geometry/coordinate.js";
import type { Placement } from "../../../../../core/placement.js";
import { secondsToTicks, TICKS_PER_SECOND } from "../../../../../core/tick.js";
import type { SpDefinition } from "../../../../../core/unit/capability/skill/index.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Attributes } from "../../../common/parameters/attributes.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { resolveToken, type TokenParameters } from "../token.js";

export const operatorId = "char_4228_closur";

export const tokenId = "token_10066_closur_ourbase";

export type Skill = {
    readonly id: string;
    readonly sp: SpDefinition;
    readonly cost: number;
    readonly durationTicks: number;
} & (
    | {
          readonly type: "S1";
          readonly dp: number;
          readonly increment: number;
          readonly limit: number;
      }
    | {
          readonly type: "S2";
          readonly dp: number;
          readonly intervalTicks: number;
          readonly periodicDp: number;
          readonly refund: number;
          readonly attack: number;
          readonly defense: number;
          readonly block: number;
          readonly targets: number;
      }
    | {
          readonly type: "S3";
          readonly intervalTicks: number;
          readonly periodicDp: number;
          readonly intervalChangeTicks: number;
          readonly scale: number;
          readonly roundsPerTarget: number;
          readonly extraTargets: number;
          readonly slowDown: number;
          readonly maxStacks: number;
          readonly slowTicks: number;
      }
);

export interface Parameters {
    readonly attributes: Attributes;
    readonly position: Exclude<Placement, "NONE">;
    readonly groupTags: readonly string[];
    readonly range: readonly TilePosition[];
    readonly blockedScale: number;
    readonly center: TokenParameters & {
        readonly refreshTicks: number;
        readonly protection: number | null;
    };
    readonly scheduling: { readonly minimumChange: number; readonly attack: number } | null;
    readonly skill: Skill;
}

function resolveSkill({ id, level }: SelectedSkill): Skill {
    const common = {
        id,
        sp: resolveSp(level, "TIME"),
        cost: level.cost,
        durationTicks: secondsToTicks(level.duration),
    };
    const bb = level.blackboard;

    switch (id) {
        case "skchr_closur_1":
            return {
                ...common,
                type: "S1",
                dp: value(bb, "cost"),
                increment: value(bb, "cost_per_add"),
                limit: value(bb, "cost_add_max"),
            };

        case "skchr_closur_2":
            return {
                ...common,
                type: "S2",
                dp: value(bb, "cost"),
                intervalTicks: value(bb, "closur_s_2[add_cost_period].interval") * TICKS_PER_SECOND,
                periodicDp: value(bb, "closur_s_2[add_cost_period].cost"),
                refund: value(bb, "cost_return"),
                attack: value(bb, "atk"),
                defense: value(bb, "def"),
                block: value(bb, "block_cnt"),
                targets: value(bb, "attack@max_target"),
            };

        case "skchr_closur_3":
            return {
                ...common,
                type: "S3",
                intervalTicks: value(bb, "closur_s_3[add_cost_period].interval") * TICKS_PER_SECOND,
                periodicDp: value(bb, "closur_s_3[add_cost_period].cost"),
                intervalChangeTicks: value(bb, "base_attack_time") * TICKS_PER_SECOND,
                scale: value(bb, "attack@atk_scale"),
                roundsPerTarget: value(bb, "attack_trigger_cnt"),
                extraTargets: value(bb, "max_trigger_cnt"),
                slowDown: value(bb, "attack@slow_down"),
                maxStacks: value(bb, "attack@max_stack_cnt"),
                slowTicks: secondsToTicks(value(bb, "attack@slow_down_time")),
            };

        default:
            throw new TypeError("unsupported Closure skill");
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables): Parameters {
    const standard = resolveStandard(operatorId, configuration, tables, ["uniequip_002_closur"]);
    const token = resolveToken(tokenId, configuration, tables, standard.module);
    const refresh = token.talents.find((talent) => talent.key === "-1");
    const scheduling = standard.talents.find((talent) => talent.key === "2");
    const protection = standard.talents.find((talent) => talent.key === "10");
    if (refresh === undefined || token.skill.level.range === null) {
        throw new TypeError("missing command center configuration");
    }

    return {
        attributes: standard.attributes,
        position: standard.position,
        groupTags: standard.groupTags,
        range: standard.range,
        blockedScale: value(standard.trait, "atk_scale"),
        center: {
            attributes: token.attributes,
            position: token.position,
            range: token.skill.level.range,
            refreshTicks: secondsToTicks(value(refresh.blackboard, "interval")),
            protection:
                protection === undefined ? null : value(protection.blackboard, "damage_scale"),
        },
        scheduling:
            scheduling === undefined
                ? null
                : {
                      minimumChange: value(scheduling.blackboard, "cost"),
                      attack: value(scheduling.blackboard, "atk"),
                  },
        skill: resolveSkill(standard.skill),
    };
}
