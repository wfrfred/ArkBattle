import type { State as BattleState } from "../../../../../../core/battle/index.js";
import type { Card } from "../../../../../../core/battle/deployment/deck/card/index.js";
import type { Ref } from "../../../../../../core/common/ref.js";
import type { TilePosition } from "../../../../../../core/geometry/coordinate.js";
import { fromTiles } from "../../../../../../core/geometry/range.js";
import type { Direction } from "../../../../../../core/geometry/direction.js";
import type { ActionCapability } from "../../../../../../core/unit/capability/action/index.js";
import type { Blocker } from "../../../../../../core/unit/capability/blocking/index.js";
import type { Sided } from "../../../../../../core/unit/capability/classification/index.js";
import type { Deployable } from "../../../../../../core/unit/capability/deployable/index.js";
import type { Facing } from "../../../../../../core/unit/capability/facing/index.js";
import type { Offense } from "../../../../../../core/unit/capability/offense/index.js";
import {
    resolveRangeTiles,
    type Range,
} from "../../../../../../core/unit/capability/range/index.js";
import type { Shifter } from "../../../../../../core/unit/capability/shifting/index.js";
import type { SkillCapability, Skill } from "../../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../../core/unit/capability/vitality/index.js";
import { ref, type Unit } from "../../../../../../core/unit/index.js";
import type { BorrowableRange } from "../../../../../common/targeting.js";
import type { RallyPoint } from "../../rally-point.js";
import type { baseToken } from "../../token.js";

export interface Imprint {
    readonly maxHp: number;
    readonly attack: number;
    readonly defense: number;
    readonly resistance: number;
    readonly block: number;
    readonly interval: number;
    readonly range: readonly TilePosition[];
    readonly direction: Direction;
    readonly mode: "MELEE" | "RANGED";
    readonly damage: "PHYSICAL" | "ARTS";
}

export interface Memory {
    readonly enteredAt: number;
    readonly copy: Imprint | null;
    readonly donor: Ref<Card> | null;
    readonly casts: number;
}

export type Flow = Unit &
    Sided &
    Blocker &
    Deployable &
    Facing &
    Offense &
    Range &
    Shifter &
    vitality.Vitality &
    ActionCapability<Flow> & {
        readonly definition: Omit<ReturnType<typeof baseToken>, "deployable"> & {
            readonly range: BorrowableRange;
            readonly flowKind: "MAIN" | "CLONE";
            readonly imprint: Imprint | null;
        };
    };

export type Main = Flow &
    RallyPoint &
    SkillCapability<Main> & {
        readonly definition: {
            readonly flowKind: "MAIN";
            readonly refresh: (battle: BattleState, host: Ref<Main>) => BattleState;
        };
        readonly skill: Skill<Memory>;
    };

export function isFlow(unit: Unit): unit is Flow {
    return (
        "flowKind" in unit.definition &&
        (unit.definition.flowKind === "MAIN" || unit.definition.flowKind === "CLONE")
    );
}

export function isMain(unit: Unit): unit is Main {
    return isFlow(unit) && unit.definition.flowKind === "MAIN";
}

export function imprint(unit: Flow) {
    return isMain(unit) ? unit.skill.state.copy : unit.definition.imprint;
}

export function flowRange(unit: Flow) {
    return fromTiles(resolveRangeTiles(unit), unit.occupancy.direction ?? "RIGHT");
}

export function restore(battle: BattleState, host: Ref<Flow>) {
    const unit = host.get(battle);
    if (unit?.lifecycle !== "ACTIVE") {
        return battle;
    }

    return vitality.increaseHp(
        battle,
        ref(unit),
        vitality.resolveMaxHp(unit.definition.vitality, unit.vitality) +
            unit.vitality.health.minusHp,
    ).state;
}
