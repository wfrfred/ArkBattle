import type { Event as BattleEvent, State as BattleState } from "arkbattle/core/battle/index.js";
import { all as allUnits, type Unit } from "arkbattle/core/unit/index.js";
import type { SceneEvent } from "../scene/index.js";
import { displayAmount } from "./amount.js";
import { projectUnitAnchor, unitKeyForId } from "./battle.js";

/**
 * Pure per-tick translation from ArkBattle's transient Battle.Event list
 * to renderer-agnostic SceneEvents. Called once per stepped tick so higher
 * playback speeds never drop events and pauses never replay them.
 */
export function extractSceneEvents(battle: BattleState): readonly SceneEvent[] {
    if (battle.events.length === 0) {
        return [];
    }

    const units = new Map<number, Unit>();

    for (const unit of allUnits(battle)) {
        units.set(unit.ref.id, unit);
    }

    for (const event of battle.events) {
        if (event.type === "UNIT_REMOVED" && !units.has(event.unitId)) {
            units.set(event.unitId, event.unit);
        }
    }

    const result: SceneEvent[] = [];

    for (const event of battle.events) {
        appendEvent(event, units, result);
    }

    return result;
}

function appendEvent(
    event: BattleEvent,
    units: ReadonlyMap<number, Unit>,
    output: SceneEvent[],
): void {
    switch (event.type) {
        case "DAMAGE":
        case "HEAL": {
            const damage = event.type === "DAMAGE";
            if (damage) {
                output.push({ type: "UNIT_HIT", unitKey: unitKeyForId(event.targetUnitId) });
            }
            const target = units.get(event.targetUnitId);
            if (!target || (!damage && event.amount <= 0)) {
                break;
            }
            const kind = damage ? event.damageType : "HEAL";
            if (event.amount > 0) {
                output.push({ type: "IMPACT", target: projectUnitAnchor(target), kind });
            }
            const amount = displayAmount(event.amount);
            output.push({
                type: "FLOATING_TEXT",
                position: target.position,
                text: event.amount === 0 ? "0" : `${damage ? "-" : "+"}${amount}`,
                tone: kind,
            });
            break;
        }

        case "ELEMENTAL_INJURY": {
            const position = units.get(event.targetUnitId)?.position;
            if (position !== undefined && event.amount > 0) {
                output.push({
                    type: "FLOATING_TEXT",
                    position,
                    text: `EP -${displayAmount(event.amount)}`,
                    tone: "ELEMENTAL",
                });
            }

            break;
        }

        case "ELEMENTAL_INJURY_HEALED": {
            const position = units.get(event.targetUnitId)?.position;
            if (position !== undefined && event.amount > 0) {
                output.push({
                    type: "FLOATING_TEXT",
                    position,
                    text: `EP +${displayAmount(event.amount)}`,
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
            const position = units.get(event.unitId)?.position;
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
