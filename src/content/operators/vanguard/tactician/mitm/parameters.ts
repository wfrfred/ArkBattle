import { value } from "../../../../../data/blackboard.js";
import { record } from "../../../../../data/json.js";
import type { Tables } from "../../../../../data/tables.js";
import { secondsToTicks, TICKS_PER_SECOND } from "../../../../../core/tick.js";
import type { Placement } from "../../../../../core/placement.js";
import type { TilePosition } from "../../../../../core/geometry/coordinate.js";
import type { SpDefinition } from "../../../../../core/unit/capability/skill/index.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { parsePlacement, resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveAttributes, type Attributes } from "../../../common/parameters/attributes.js";
import { resolveTalents } from "../../../common/parameters/talent.js";
import { selectTrust } from "../../../common/parameters/trust.js";
import { selectRange } from "../../../common/parameters/range.js";
import { resolveSp } from "../../../common/parameters/skill.js";

export const operatorId = "char_4147_mitm";

export const tokenId = "token_10037_mitm_trshrb";

const moduleId = "uniequip_002_mitm";

export interface CarParameters {
    readonly position: Placement;
    readonly attributes: Attributes;
    readonly range: readonly TilePosition[];
    readonly refreshTicks: number;
    readonly liveBlock: number;
    readonly taunt: number;
    readonly wreck: {
        readonly hp: number;
        readonly block: number;
        readonly defense: number;
        readonly attack: number;
    };
}

export type Skill = {
    readonly id: string;
    readonly sp: SpDefinition;
    readonly cost: number;
} & (
    | {
          readonly type: "S1";
          readonly dp: number;
          readonly damageScale: number;
          readonly area: readonly TilePosition[];
      }
    | {
          readonly type: "S2";
          readonly durationTicks: number;
          readonly attack: number;
          readonly defense: number;
          readonly block: number;
          readonly dp: number;
          readonly intervalTicks: number;
      }
);

export interface Parameters {
    readonly position: Exclude<Placement, "NONE">;
    readonly attributes: Attributes;
    readonly groupTags: readonly string[];
    readonly range: readonly TilePosition[];
    readonly blockedScale: number;
    readonly car: CarParameters;
    readonly skill: Skill;
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables): Parameters {
    const standard = resolveStandard(operatorId, configuration, tables, [moduleId]);
    const token = record(tables.characters[tokenId], "Mitm car record");
    const attributes = resolveAttributes(
        token,
        {
            elite: configuration.elite,
            level: configuration.level,
            potential: 1,
        },
        selectTrust(tables.favor, 0),
        null,
    );
    const talents = resolveTalents(token, configuration, standard.module, "TOKEN");
    const talent = talents.find((item) => item.key === "1");
    const moduleTalent = talents.find((item) => item.key === "10");
    if (talent === undefined) {
        throw new TypeError("unsupported Mitm token talent");
    }

    const { id, level } = standard.skill;
    const common = { id, sp: resolveSp(level, "TIME"), cost: level.cost };
    const bb = level.blackboard;
    let skill: Skill;
    if (id === "skchr_mitm_1" && level.range !== null) {
        skill = {
            ...common,
            type: "S1",
            dp: value(bb, "cost"),
            damageScale: value(bb, "aoe_damage_scale"),
            area: level.range,
        };
    } else if (id === "skchr_mitm_2") {
        skill = {
            ...common,
            type: "S2",
            durationTicks: secondsToTicks(level.duration),
            attack: value(bb, "atk"),
            defense: value(bb, "mitm_s_2[to_token].def"),
            block: value(bb, "mitm_s_2[to_token].block_cnt"),
            dp: value(bb, "mitm_s_2[cost].cost"),
            intervalTicks: value(bb, "mitm_s_2[cost].interval") * TICKS_PER_SECOND,
        };
    } else {
        throw new TypeError("unsupported Mitm skill");
    }

    const tokenBoard = talent.blackboard;

    return {
        attributes: standard.attributes,
        position: standard.position,
        groupTags: standard.groupTags,
        range: standard.range,
        blockedScale: value(standard.trait, "atk_scale"),
        car: {
            position: parsePlacement(token.position),
            attributes,
            range: selectRange(token, tables.ranges, configuration.elite),
            refreshTicks: secondsToTicks(value(tokenBoard, "interval")),
            liveBlock: value(tokenBoard, "block_cnt"),
            taunt: moduleTalent === undefined ? 0 : value(moduleTalent.blackboard, "taunt_level"),
            wreck: {
                hp: value(tokenBoard, "trshrb_t_1[trash_born].max_hp"),
                block: value(tokenBoard, "trshrb_t_1[trash_born].block_cnt"),
                defense: value(tokenBoard, "trshrb_t_1[trash_born].def"),
                attack: value(tokenBoard, "trshrb_t_1[trash_born].atk"),
            },
        },
        skill,
    };
}
