import type { Event as BattleEvent, State as BattleState } from "arkbattle/core/battle/index.js";
import { all as allUnits } from "arkbattle/core/unit/index.js";
import type { SceneEvent, WorldCoord } from "../scene/index.js";
import { unitKeyForId } from "./battle.js";

/**
 * Pure per-tick translation from ArkBattle's transient Battle.Event list
 * to renderer-agnostic SceneEvents. Called once per stepped tick so higher
 * playback speeds never drop events and pauses never replay them.
 */
export function extractSceneEvents(battle: BattleState): readonly SceneEvent[] {
    if (battle.events.length === 0) {
        return [];
    }

    const positions = new Map<number, WorldCoord>();

    for (const unit of allUnits(battle)) {
        positions.set(unit.ref.id, unit.position);
    }

    for (const event of battle.events) {
        if (event.type === "UNIT_REMOVED" && !positions.has(event.unitId)) {
            positions.set(event.unitId, event.unit.position);
        }
    }

    const result: SceneEvent[] = [];

    for (const event of battle.events) {
        appendEvent(event, positions, result);
    }

    return result;
}

function appendEvent(
    event: BattleEvent,
    positions: ReadonlyMap<number, WorldCoord>,
    output: SceneEvent[],
): void {
    switch (event.type) {
        case "DAMAGE": {
            output.push({ type: "UNIT_HIT", unitKey: unitKeyForId(event.targetUnitId) });
            const position = positions.get(event.targetUnitId);
            if (position !== undefined) {
                const amount = Math.round(event.amount);
                output.push({
                    type: "FLOATING_TEXT",
                    position,
                    // Event.DAMAGE only carries actual HP loss, not cancel reason (MISS vs BLOCKED).
                    text: amount === 0 ? "0" : `-${amount}`,
                    tone: event.damageType,
                });
            }

            break;
        }

        case "HEAL": {
            const position = positions.get(event.targetUnitId);
            if (position !== undefined && event.amount > 0) {
                output.push({
                    type: "FLOATING_TEXT",
                    position,
                    text: `+${Math.round(event.amount)}`,
                    tone: "HEAL",
                });
            }

            break;
        }

        case "ELEMENTAL_INJURY": {
            const position = positions.get(event.targetUnitId);
            if (position !== undefined && event.amount > 0) {
                output.push({
                    type: "FLOATING_TEXT",
                    position,
                    text: `EP -${Math.round(event.amount)}`,
                    tone: "ELEMENTAL",
                });
            }

            break;
        }

        case "ELEMENTAL_INJURY_HEALED": {
            const position = positions.get(event.targetUnitId);
            if (position !== undefined && event.amount > 0) {
                output.push({
                    type: "FLOATING_TEXT",
                    position,
                    text: `EP +${Math.round(event.amount)}`,
                    tone: "HEAL",
                });
            }

            break;
        }

        case "ELEMENTAL_BURST":
            output.push({
                type: "FLOATING_TEXT",
                position: event.position,
                text: `${event.elementType} BURST`,
                tone: "BURST",
            });
            break;

        case "ACTION_RELEASED":
            output.push({
                type: "UNIT_ACTION_RELEASED",
                unitKey: unitKeyForId(event.sourceUnitId),
            });
            break;

        case "SKILL_ACTIVATED": {
            const position = positions.get(event.unitId);
            if (position !== undefined) {
                output.push({
                    type: "FLOATING_TEXT",
                    position,
                    text: "SKILL",
                    tone: "SKILL",
                });
            }

            break;
        }

        case "CONTENT":
        case "ACTION_FINISHED":
        case "ACTION_CANCELLED":
        case "SKILL_ENDED":
        case "UNIT_REMOVED":
            break;
    }
}
