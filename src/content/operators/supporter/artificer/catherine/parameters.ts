import type { Placement } from "../../../../../core/placement.js";
import type { TilePosition } from "../../../../../core/geometry/coordinate.js";
import { assertPositiveSafeInteger } from "../../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import type { SpDefinition } from "../../../../../core/unit/capability/skill/index.js";
import { denseArray, record } from "../../../../../data/json.js";
import type { Tables } from "../../../../../data/tables.js";
import {
    selectPhase,
    type Configuration,
    type SkillSelection,
} from "../../../common/parameters/configuration.js";
import { resolveAttributes, type Attributes } from "../../../common/parameters/attributes.js";
import { selectRange } from "../../../common/parameters/range.js";
import { selectTrust } from "../../../common/parameters/trust.js";
import { resolveTalents } from "../../../common/parameters/talent.js";
import { parsePlacement, resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp } from "../../../common/parameters/skill.js";
import { value } from "../../../../../data/blackboard.js";
import type { SupplyParameters } from "../device-supply.js";
import { deviceSupply } from "../module.js";

export const operatorId = "char_4162_cathy";

export const tokenId = "token_10041_cathy_catsld";

const moduleId = "uniequip_002_cathy";

export interface DeviceParameters extends SupplyParameters {
    readonly position: Placement;
    readonly attributes: Pick<
        Attributes,
        "maxHp" | "defense" | "resistance" | "recoverySpeed" | "taunt" | "cost" | "redeployTime"
    >;
    readonly capRatio: number;
    readonly recoveryRatio: number;
    readonly delayTicks: number;
    readonly intervalTicks: number;
    readonly range: readonly TilePosition[];
}

export type Skill =
    | {
          readonly id: string;
          readonly type: "S1";
          readonly sp: null;
          readonly attack: number;
          readonly defense: number;
      }
    | {
          readonly id: string;
          readonly type: "S2";
          readonly sp: SpDefinition;
          readonly cost: number;
          readonly durationTicks: number;
          readonly maxHp: number;
          readonly defense: number;
          readonly recoveryRatio: number;
          readonly intervalTicks: number;
      };

export interface Parameters {
    readonly position: Exclude<Placement, "NONE">;
    readonly attributes: Attributes;
    readonly groupTags: readonly string[];
    readonly range: readonly TilePosition[];
    readonly device: DeviceParameters;
    readonly skill: Skill;
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables): Parameters {
    const standard = resolveStandard(operatorId, configuration, tables, [moduleId]);
    const token = record(tables.characters[tokenId], "Catherine device record");
    const attributes = resolveAttributes(
        token,
        { elite: configuration.elite, level: configuration.level, potential: 1 },
        selectTrust(tables.favor, 0),
        null,
    );
    const talent = resolveTalents(token, configuration, standard.module, "TOKEN").find(
        (talent) => talent.key === "1",
    );
    const ownerTalent = standard.talents.find((talent) => talent.key === "1");
    if (talent === undefined || ownerTalent === undefined) {
        throw new TypeError("unsupported Catherine device talent");
    }

    const { id, level } = standard.skill;
    let skill: Skill;
    if (id === "skchr_cathy_1") {
        skill = {
            id,
            type: "S1",
            sp: resolveSp(level, null),
            attack: value(level.blackboard, "s1_atk"),
            defense: value(level.blackboard, "s1_def"),
        };
    } else if (id === "skchr_cathy_2") {
        skill = {
            id,
            type: "S2",
            sp: resolveSp(level, "TIME"),
            cost: level.cost,
            durationTicks: secondsToTicks(level.duration),
            maxHp: value(level.blackboard, "max_hp"),
            defense: value(level.blackboard, "def"),
            recoveryRatio: value(level.blackboard, "overwrite_ratio"),
            intervalTicks: secondsToTicks(value(level.blackboard, "interval")),
        };
    } else {
        throw new TypeError("unsupported Catherine skill");
    }

    const phase = selectPhase(token, configuration.elite);
    const frame = record(denseArray(phase.attributesKeyFrames, "device frames")[0], "device frame");
    const caps = record(frame.data, "device attributes");

    assertPositiveSafeInteger(caps.maxDeployCount, "device active limit");
    assertPositiveSafeInteger(caps.maxDeckStackCnt, "device stock limit");
    const { cost, stockLimit } = deviceSupply(standard.module, tokenId, {
        cost: attributes.cost,
        stockLimit: caps.maxDeckStackCnt,
    });

    return {
        attributes: standard.attributes,
        position: standard.position,
        groupTags: standard.groupTags,
        range: standard.range,
        skill,
        device: {
            position: parsePlacement(token.position),
            attributes: {
                maxHp: attributes.maxHp,
                defense: attributes.defense,
                resistance: attributes.resistance,
                recoverySpeed: attributes.recoverySpeed,
                taunt: attributes.taunt,
                cost,
                redeployTime: attributes.redeployTime,
            },
            initialStock: value(ownerTalent.blackboard, "cnt"),
            stockLimit,
            activeLimit: caps.maxDeployCount,
            capRatio: value(talent.blackboard, "max_shield_ratio"),
            recoveryRatio: value(talent.blackboard, "shield_ratio_each_trigger"),
            delayTicks: secondsToTicks(value(talent.blackboard, "interval")),
            intervalTicks: secondsToTicks(
                value(talent.blackboard, "catsld_t_1[timer][interval].interval"),
            ),
            range: selectRange(token, tables.ranges, configuration.elite),
        },
    };
}
