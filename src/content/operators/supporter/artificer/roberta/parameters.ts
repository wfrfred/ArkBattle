import type { TilePosition } from "../../../../../core/geometry/coordinate.js";
import { assertPositiveSafeInteger } from "../../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import type { SpDefinition } from "../../../../../core/unit/capability/skill/index.js";
import { denseArray, record } from "../../../../../data/json.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import {
    growth,
    resolveAttributes,
    resolveTrust,
    type Attributes,
} from "../../../common/parameters/growth.js";
import { selectTalents } from "../../../common/parameters/talent.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp } from "../../../common/parameters/skill.js";
import { value } from "../../../common/parameters/blackboard.js";
import { deviceSupply } from "../module.js";

export const operatorId = "char_484_robrta";

export const tokenId = "token_10018_robrta_mach";

const moduleId = "uniequip_002_robrta";

export interface MachineParameters {
    readonly attributes: Pick<
        Attributes,
        "maxHp" | "defense" | "resistance" | "recoverySpeed" | "taunt" | "cost" | "redeployTime"
    >;
    readonly initialStock: number;
    readonly stockLimit: number;
    readonly activeLimit: number;
    readonly defense: number;
    readonly charges: number;
    readonly durationTicks: number;
    readonly range: readonly TilePosition[];
}

export type Skill = {
    readonly id: string;
    readonly sp: SpDefinition;
    readonly cost: number;
    readonly durationTicks: number;
    readonly defense: number;
} & (
    | { readonly type: "S1"; readonly attack: number }
    | { readonly type: "S2"; readonly blockCapacity: number; readonly recharge: number }
);

export interface Parameters {
    readonly attributes: Attributes;
    readonly groupTags: readonly string[];
    readonly range: readonly TilePosition[];
    readonly machine: MachineParameters;
    readonly skill: Skill;
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables): Parameters {
    const standard = resolveStandard(operatorId, configuration, tables, [moduleId]);
    const token = record(tables.characters[tokenId], "Roberta machine record");
    const baseToken = { ...configuration, potential: 1 as const, trust: 0, module: null };
    const tokenGrowth = growth(token, tables.ranges, baseToken);
    const attributes = resolveAttributes(
        tokenGrowth,
        baseToken,
        null,
        resolveTrust(tables.favor, 0),
    );
    const talent = selectTalents(token, configuration, standard.module, true).find(
        (talent) => talent.key === "1" || talent.key === "1+",
    );
    const ownerTalent = standard.talents.find((talent) => talent.key === "1");
    if (talent === undefined || ownerTalent === undefined) {
        throw new TypeError("unsupported Roberta machine talent");
    }

    const { id, level } = standard.skill;
    if (id !== "skchr_robrta_1" && id !== "skchr_robrta_2") {
        throw new TypeError("unsupported Roberta skill");
    }

    const common = {
        id,
        sp: resolveSp(level, "TIME"),
        cost: level.cost,
        durationTicks: secondsToTicks(level.duration),
        defense: value(level.blackboard, "def"),
    };
    const skill: Skill =
        id === "skchr_robrta_1"
            ? { ...common, type: "S1", attack: value(level.blackboard, "atk") }
            : {
                  ...common,
                  type: "S2",
                  blockCapacity: value(level.blackboard, "block_cnt"),
                  recharge: value(level.blackboard, "robrta_s_2[recharge].cnt"),
              };

    const phase = record(
        denseArray(token.phases, "machine phases")[configuration.elite],
        "machine phase",
    );
    const frame = record(
        denseArray(phase.attributesKeyFrames, "machine frames")[0],
        "machine frame",
    );
    const caps = record(frame.data, "machine attributes");

    assertPositiveSafeInteger(caps.maxDeployCount, "machine active limit");
    assertPositiveSafeInteger(caps.maxDeckStackCnt, "machine stock limit");
    const { cost, stockLimit } = deviceSupply(standard.module, tokenId, {
        cost: attributes.cost,
        stockLimit: caps.maxDeckStackCnt,
    });

    return {
        attributes: standard.attributes,
        groupTags: standard.groupTags,
        range: standard.range,
        skill,
        machine: {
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
            defense: value(talent.blackboard, "def"),
            charges: talent.key === "1+" ? 2 : 1,
            durationTicks: secondsToTicks(value(talent.blackboard, "duration")),
            range: tokenGrowth.phase.range,
        },
    };
}
