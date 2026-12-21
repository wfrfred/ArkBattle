import type { State as BattleState } from "arkbattle/core/battle/index.js";
import type { Ref } from "arkbattle/core/common/ref.js";
import { Vec2 } from "arkbattle/core/common/vector.js";
import { hasDeployable } from "arkbattle/core/unit/capability/deployable/index.js";
import { hasSkill } from "arkbattle/core/unit/capability/skill/index.js";
import type { Ulpianus } from "arkbattle/content/operators/guard/crusher/ulpianus/unit.js";
import type { Voyage } from "arkbattle/content/operators/guard/crusher/ulpianus/s3/card.js";
import {
    returnedHome,
    returnStarted,
    voyageResumed,
} from "arkbattle/content/operators/guard/crusher/ulpianus/s3/event.js";
import {
    isBackHome,
    isOnVoyage,
} from "arkbattle/content/operators/guard/crusher/ulpianus/s3/movement.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (_battle, unit) => {
    if (!hasSkill(unit) || unit.skill.definition.id !== "skchr_ulpia_3") {
        return null;
    }
    if (isBackHome(unit.skill)) {
        return "S3_Restore";
    }

    return isOnVoyage(unit.skill) ? "S3_Respawn_A" : null;
};

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ actionId }) =>
    actionId === "ulpianus/s3-attack" ? "S3_Respawn_A" : null;

function landedInPlace(battle: BattleState, host: Ref<Ulpianus>) {
    const unit = host.get(battle);
    const journey = (unit?.skill.activation?.state as Voyage | undefined)?.journey;
    if (unit && journey) {
        return Vec2.equal(journey.origin, unit.occupancy.tile);
    }

    // Removal clears the activation. Pair only this entry with its card's preceding self-redeploy.
    const removed = battle.events.find(
        (event) => event.type === "UNIT_REMOVED" && event.unit.ref === host,
    );
    const landed = unit ?? (removed?.type === "UNIT_REMOVED" ? removed.unit : undefined);
    if (!landed || !hasDeployable(landed) || !landed.deployable.card) {
        return undefined;
    }

    let departure;
    for (const event of battle.events) {
        if (event.type === "UNIT_ENTERED" && event.unit === host) {
            return departure?.tick === event.tick
                ? Vec2.equal(departure.tile, landed.occupancy.tile)
                : undefined;
        }
        if (
            event.type === "UNIT_REMOVED" &&
            event.reason === "REDEPLOY_SELF" &&
            hasDeployable(event.unit) &&
            event.unit.deployable.card === landed.deployable.card
        ) {
            departure = { tick: event.tick, tile: event.unit.occupancy.tile };
        }
    }
    return undefined;
}

export const register: NonNullable<PresentationModule["register"]> = (on) => {
    on(returnStarted, ({ host }, output) => {
        output.transition(host, "RETURN");
    });
    on(returnedHome, ({ host }, output) => {
        output.transition(host, "S3_Restore");
    });
    on(voyageResumed, ({ host }, output, battle) => {
        // Tile equality approximates the native ulpia_respawn_in_place flag.
        const inPlace = landedInPlace(battle, host);
        if (inPlace !== undefined) {
            output.transition(host, inPlace ? "S3_Respawn_B" : "S3_Respawn_A");
        }
    });
};
