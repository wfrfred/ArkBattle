import {
    assertNonnegativeSafeInteger,
    assertPositiveSafeInteger,
} from "../../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import { denseArray, record } from "../../../../../data/json.js";
import type { Tables } from "../../../../../data/tables.js";
import { parseGroupTags } from "../../../../common/tags.js";
import { resolveAttributes } from "../../../common/parameters/attributes.js";
import {
    selectPhase,
    type Configuration,
    type SkillSelection,
} from "../../../common/parameters/configuration.js";
import type { ModuleStage } from "../../../common/parameters/module.js";
import { parsePlacement, resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { resolveTalents } from "../../../common/parameters/talent.js";
import { selectTrust } from "../../../common/parameters/trust.js";
import { baseLimit, rinXRange, rinYLimit } from "../module.js";

export const operatorId = "char_179_cgbird";

export const tokenId = "token_10003_cgbird_bird";

function resolveCage(
    configuration: Configuration,
    tables: Tables,
    module: ModuleStage | null,
    count: number,
) {
    const token = record(tables.characters[tokenId], "phantom");
    const talent = resolveTalents(token, configuration, module, "TOKEN").find(
        (entry) => entry.key === "2",
    );
    if (!talent) {
        throw new TypeError("missing phantom talent");
    }

    const { elite, level } = configuration;
    const phase = selectPhase(token, elite);
    const frame = record(
        denseArray(phase.attributesKeyFrames, "phantom frames")[0],
        "phantom frame",
    );
    const { maxDeployCount, maxDeckStackCnt } = record(frame.data, "phantom attributes");
    assertPositiveSafeInteger(maxDeployCount, "phantom base limit");
    assertNonnegativeSafeInteger(maxDeckStackCnt, "phantom stock");
    assertPositiveSafeInteger(count, "phantom recharge");
    const activeLimit = maxDeployCount + value(talent.blackboard, "max_deploy_count");
    assertPositiveSafeInteger(activeLimit, "phantom active limit");

    return {
        count,
        activeLimit,
        stockLimit: Math.max(activeLimit, maxDeckStackCnt),
        position: parsePlacement(token.position),
        groupTags: parseGroupTags(token),
        attributes: resolveAttributes(
            token,
            { elite, level, potential: 1 },
            selectTrust(tables.favor, 0),
            null,
        ),
        dodge: value(talent.blackboard, "prob"),
        loss: value(talent.blackboard, "hp_ratio"),
    };
}

function resolveSkill({ id, level }: SelectedSkill, limit: number) {
    const { blackboard, cost } = level;
    const common = { cost, sp: resolveSp(level, "TIME") };

    switch (id) {
        case "skcom_heal_up[3]":
            return {
                ...common,
                id,
                type: "S1" as const,
                durationTicks: secondsToTicks(level.duration),
                attack: value(blackboard, "atk"),
            };

        case "skchr_cgbird_2":
            return {
                ...common,
                id,
                type: "S2" as const,
                limit,
                durationTicks: secondsToTicks(value(blackboard, "duration")),
                scale: value(blackboard, "atk_scale"),
                resistance: value(blackboard, "magic_resistance"),
            };

        case "skchr_cgbird_3":
            if (level.range === null) {
                throw new TypeError("missing Sanctuary range");
            }

            return {
                ...common,
                id,
                type: "S3" as const,
                limit,
                durationTicks: secondsToTicks(level.duration),
                range: level.range,
                attack: value(blackboard, "atk"),
                resistance: value(blackboard, "magic_resistance"),
                dodge: value(blackboard, "prob"),
            };

        default:
            throw new TypeError(`unsupported skill ${id} for ${operatorId}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, range, position, groupTags, talents, skill, module } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_cgbird", "uniequip_003_cgbird"],
    );
    const protection = talents.find((entry) => entry.key === "1");
    const supply = talents.find((entry) => entry.key === "2");
    const expansion = talents.find((entry) => entry.key === "10_root");
    if (!protection) {
        throw new TypeError("missing Nightingale protection talent");
    }

    return {
        attributes,
        range,
        position,
        groupTags,
        rangeOverride:
            configuration.module?.id === "uniequip_002_cgbird" ? rinXRange(talents, tables) : null,
        limit: expansion ? rinYLimit(expansion.blackboard, "attack@max_target") : baseLimit,
        protection: {
            resistance: value(protection.blackboard, "magic_resistance"),
            healingScale:
                protection.blackboard.find((entry) => entry.key === "heal_scale")?.value ?? 1,
        },
        cage: supply
            ? resolveCage(configuration, tables, module, value(supply.blackboard, "cnt"))
            : null,
        skill: resolveSkill(
            skill,
            expansion ? rinYLimit(expansion.blackboard, "skill@max_target") : baseLimit,
        ),
    };
}

export type Parameters = ReturnType<typeof resolve>;
