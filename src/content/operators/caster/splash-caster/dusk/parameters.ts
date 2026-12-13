import { secondsToTicks } from "../../../../../core/tick.js";
import { parseBlackboard, value } from "../../../../../data/blackboard.js";
import { record } from "../../../../../data/json.js";
import type { Tables } from "../../../../../data/tables.js";
import { parseGroupTags } from "../../../../common/tags.js";
import { resolveAttributes } from "../../../common/parameters/attributes.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import type { ModuleStage } from "../../../common/parameters/module.js";
import { selectRange } from "../../../common/parameters/range.js";
import { parsePlacement, resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { resolveTalents } from "../../../common/parameters/talent.js";
import { selectTrust } from "../../../common/parameters/trust.js";
import { spcXRange } from "../module.js";

export const operatorId = "char_2015_dusk";

export const tokenId = "token_10015_dusk_drgn";

const moduleX = "uniequip_002_dusk";
const moduleY = "uniequip_003_dusk";

function resolveSkill({ id, level }: SelectedSkill) {
    const { range, blackboard, cost, duration } = level;
    const base = { id, sp: resolveSp(level, "TIME"), cost };
    if (id === "skchr_dusk_1") {
        return { ...base, type: "S1" as const, scale: value(blackboard, "atk_scale") };
    }
    if (range === null) {
        throw new TypeError("Dusk skill requires a range");
    }

    const mode = {
        ...base,
        range,
        durationTicks: secondsToTicks(duration),
        attack: value(blackboard, "atk"),
    };

    switch (id) {
        case "skchr_dusk_2":
            return {
                ...mode,
                type: "S2" as const,
                speed: value(blackboard, "attack_speed"),
                threshold: value(blackboard, "hp_ratio"),
                scale: value(blackboard, "damage_scale"),
            };

        case "skchr_dusk_3":
            return {
                ...mode,
                type: "S3" as const,
                interval: value(blackboard, "base_attack_time"),
            };

        default:
            throw new RangeError(`unsupported Dusk skill ${id}`);
    }
}

function resolveFreeling(
    configuration: Configuration,
    tables: Tables,
    module: ModuleStage | null,
    durationTicks: number,
) {
    const token = record(tables.characters[tokenId], "Freeling");
    const panel = module?.tokenAttributeBlackboard[tokenId];
    const bonus =
        panel === undefined
            ? null
            : parseBlackboard(panel, "Freeling module", {
                  allowEmptyKeys: false,
                  allowMissingValueStr: false,
              });
    const recovery = resolveTalents(token, configuration, module, "TOKEN").find(
        (candidate) => candidate.key === "10",
    );
    const { elite, level } = configuration;
    // 小自在的信赖表只有第 50 帧，全部属性加成为零。
    const attributes = resolveAttributes(
        token,
        { elite, level, potential: 1 },
        selectTrust(tables.favor, 100),
        bonus === null
            ? null
            : {
                  maxHp: value(bonus, "max_hp"),
                  attack: value(bonus, "atk"),
                  defense: value(bonus, "def"),
              },
    );

    return {
        attributes,
        groupTags: parseGroupTags(token),
        position: parsePlacement(token.position),
        range: selectRange(token, tables.ranges, elite),
        durationTicks,
        pair: configuration.module?.id === moduleY && configuration.module.level >= 2,
        recovery:
            recovery === undefined
                ? null
                : {
                      intervalTicks: secondsToTicks(value(recovery.blackboard, "interval")),
                      sp: value(recovery.blackboard, "sp"),
                  },
    };
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents, module } = resolveStandard(
        operatorId,
        configuration,
        tables,
        [moduleX, moduleY, "uniequip_004_dusk"],
    );
    const mastery = talents.find((candidate) => candidate.key === "1");
    const finishingTouch = talents.find((candidate) => candidate.key === "2");

    return {
        attributes,
        groupTags,
        position,
        range,
        rangeOverride: configuration.module?.id === moduleX ? spcXRange(talents, tables) : null,
        skill: resolveSkill(skill),
        mastery:
            mastery === undefined
                ? null
                : {
                      attack: value(mastery.blackboard, "atk"),
                      limit: value(mastery.blackboard, "max_stack_cnt"),
                  },
        freeling:
            finishingTouch === undefined
                ? null
                : resolveFreeling(
                      configuration,
                      tables,
                      module,
                      secondsToTicks(value(finishingTouch.blackboard, "attack@tokenduration")),
                  ),
    };
}

export type Parameters = ReturnType<typeof resolve>;

export type Freeling = NonNullable<Parameters["freeling"]>;
