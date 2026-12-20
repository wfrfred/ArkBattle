import {
    isContentEvent,
    type ContentEvent,
    type State as BattleState,
} from "arkbattle/core/battle/index.js";
import { cardForUnit } from "arkbattle/core/battle/deployment/index.js";
import type { Ref } from "arkbattle/core/common/ref.js";
import { ref as projectileRef, type Projectile } from "arkbattle/core/projectile/index.js";
import { TICKS_PER_SECOND } from "arkbattle/core/tick.js";
import { ref as unitRef, type Unit } from "arkbattle/core/unit/index.js";
import type { ExecutionRef } from "arkbattle/core/unit/capability/action/index.js";
import { isPresent } from "arkbattle/core/unit/capability/presence/index.js";
import {
    actionBodyStarted,
    actionStarted,
    attackStarted,
    skillStageStarted,
    skillStartupEnded,
    skillStartupStarted,
} from "arkbattle/content/common/actions/event.js";
import { modeTransition } from "arkbattle/content/common/mode.js";
import {
    projectileImpact,
    projectileLaunched,
} from "arkbattle/content/common/projectiles/event.js";
import type { SceneEvent, UnitAnchor, WorldCoord } from "../scene/index.js";
import type { SpineCue } from "../spine/frame.js";
import { displayAmount } from "./amount.js";
import {
    type FlagStatusKind,
    projectileKeyForId,
    projectUnitAnchor,
    projectUnitLayer,
    unitKeyForId,
} from "./battle.js";

type Anchor = (unit: Ref<Unit>, position: WorldCoord) => UnitAnchor;

export interface ContentPresentation {
    readonly bodyEffects?: ReadonlyMap<string, string>;
    readonly effectFlags?: ReadonlyMap<string, FlagStatusKind>;
    readonly alwaysShowHp?: ReadonlySet<string>;
    readonly spAsAmmo?: ReadonlySet<string>;
    readonly event?: (event: ContentEvent, anchor: Anchor) => SceneEvent | undefined;
    readonly loopEffects?: (battle: BattleState, unit: Unit) => readonly string[];
}

function eventLookup(battle: BattleState) {
    const removed = new Map<Ref<Unit>, Unit>();
    const ended = new Map<Ref<Projectile>, Projectile>();
    for (const event of battle.events) {
        if (event.type === "UNIT_REMOVED") {
            removed.set(unitRef(event.unit), event.unit);
        } else if (event.type === "PROJECTILE_ENDED") {
            ended.set(projectileRef(event.projectile), event.projectile);
        }
    }

    const anchor: Anchor = (reference, position) => {
        const unit = reference.get(battle) ?? removed.get(reference);
        if (unit) {
            return projectUnitAnchor(unit, position);
        }

        return {
            key: unitKeyForId(reference.id),
            position,
            layer: "GROUND",
            side: "NEUTRAL",
            role: "OTHER",
            tile: null,
            occupancySlot: null,
        };
    };

    return {
        anchor,
        projectile: (reference: Ref<Projectile>) => reference.get(battle) ?? ended.get(reference),
    };
}

export function extractSceneEvents(
    battle: BattleState,
    content?: ContentPresentation,
): readonly SceneEvent[] {
    return projectEvents(battle, content);
}

export interface AnimationTrack {
    readonly attacks: Map<Ref<Unit>, ExecutionRef>;
    readonly cues: SpineCue[];
}

export function projectEvents(
    battle: BattleState,
    content?: ContentPresentation,
    animation?: AnimationTrack,
): readonly SceneEvent[] {
    if (!battle.events.length) {
        return [];
    }

    const { anchor, projectile } = eventLookup(battle);
    const scene: SceneEvent[] = [];
    for (const event of battle.events) {
        const timeSeconds = event.tick / TICKS_PER_SECOND;
        switch (event.type) {
            case "UNIT_ENTERED": {
                const unit = event.unit.get(battle);
                if (
                    animation &&
                    unit?.lifecycle === "ACTIVE" &&
                    isPresent(unit) &&
                    cardForUnit(battle, event.unit)
                ) {
                    animation.cues.push({
                        type: "DEPLOYED",
                        unitKey: unitKeyForId(event.unit.id),
                        timeSeconds,
                    });
                }
                break;
            }
            case "UNIT_REMOVED":
                animation?.attacks.delete(unitRef(event.unit));
                animation?.cues.push({
                    type: "REMOVED",
                    unitKey: unitKeyForId(event.unit.ref.id),
                    timeSeconds,
                    death: event.reason === "DEATH",
                    definitionId: event.unit.definition.id,
                    position: event.unit.position,
                    layer: projectUnitLayer(event.unit),
                });
                break;
            case "UNIT_DISAPPEARED":
            case "UNIT_APPEARED":
            case "UNIT_RELOCATED":
                scene.push({
                    type: event.type,
                    unitKey: unitKeyForId(event.unit.id),
                    position: event.type === "UNIT_RELOCATED" ? event.to : event.position,
                });
                break;
            case "DAMAGE":
            case "HEAL": {
                const damage = event.type === "DAMAGE";
                if (event.position === null || (!damage && event.amount <= 0)) {
                    break;
                }

                const kind = damage ? event.damageType : "HEAL";
                if (damage && event.cancelReason === null) {
                    scene.push({ type: "UNIT_HIT", unitKey: unitKeyForId(event.target.id) });
                }
                if (event.amount > 0) {
                    scene.push({
                        type: "IMPACT",
                        target: anchor(event.target, event.position),
                        kind,
                    });
                }
                const amount = displayAmount(event.amount);
                scene.push({
                    type: "FLOATING_TEXT",
                    position: event.position,
                    text:
                        damage && event.cancelReason
                            ? event.cancelReason
                            : event.amount === 0
                              ? "0"
                              : `${damage ? "-" : "+"}${amount}`,
                    tone: kind,
                });
                break;
            }
            case "BARRIER_ABSORBED":
                scene.push({
                    type: "FLOATING_TEXT",
                    position: event.position,
                    text: `BARRIER -${displayAmount(event.amount)}`,
                    tone: "BARRIER",
                });
                break;
            case "ELEMENTAL_INJURY":
            case "ELEMENTAL_INJURY_HEALED":
                if (event.amount > 0) {
                    const injury = event.type === "ELEMENTAL_INJURY";
                    scene.push({
                        type: "FLOATING_TEXT",
                        position: event.position,
                        text: `EP ${injury ? "-" : "+"}${displayAmount(event.amount)}`,
                        tone: injury ? "ELEMENTAL" : "HEAL",
                    });
                }
                break;
            case "ELEMENTAL_BURST":
                scene.push({
                    type: "FLOATING_TEXT",
                    position: event.position,
                    text: event.elementType + " BURST",
                    tone: "BURST",
                });
                break;
            case "ACTION_RELEASED":
                if (animation?.attacks.get(event.execution.host) === event.execution) {
                    animation.cues.push({
                        type: "ACTION_RELEASED",
                        unitKey: unitKeyForId(event.execution.host.id),
                        timeSeconds,
                    });
                }
                scene.push({
                    type: "UNIT_ACTION_RELEASED",
                    unitKey: unitKeyForId(event.execution.host.id),
                });
                break;
            case "ACTION_FINISHED":
            case "ACTION_CANCELLED": {
                const host = event.execution.host;
                if (animation?.attacks.get(host) === event.execution) {
                    animation.attacks.delete(host);
                    animation.cues.push({
                        type: event.type,
                        unitKey: unitKeyForId(host.id),
                        timeSeconds,
                    });
                }
                break;
            }
            case "SKILL_ACTIVATED":
            case "SKILL_ENDED":
                animation?.cues.push({
                    type: event.type,
                    ...(event.type === "SKILL_ENDED" && { end: event.end }),
                    unitKey: unitKeyForId(event.activation.host.id),
                    timeSeconds,
                });
                if (
                    event.type === "SKILL_ACTIVATED" &&
                    anchor(event.activation.host, event.position).side === "ALLY"
                ) {
                    scene.push({
                        type: "FLOATING_TEXT",
                        position: event.position,
                        text: "SKILL",
                        tone: "SKILL",
                    });
                }
                break;
            case "PROJECTILE_ENDED":
                scene.push({
                    type: event.type,
                    projectileKey: projectileKeyForId(event.projectile.id),
                    kind: event.projectile.definition.id,
                    position: event.projectile.position,
                    reason: event.reason,
                });
                break;
            case "CONTENT": {
                if (isContentEvent(event, projectileLaunched)) {
                    const { position, source } = event.payload;
                    const shot = projectile(event.payload.projectile);
                    if (!shot) {
                        break;
                    }
                    scene.push({
                        type: "PROJECTILE_LAUNCHED",
                        projectileKey: projectileKeyForId(shot.id),
                        sourceKey: source && unitKeyForId(source.id),
                        kind: shot.definition.id,
                        position,
                        timeSeconds,
                    });
                } else if (isContentEvent(event, projectileImpact)) {
                    const { position, target } = event.payload;
                    const shot = projectile(event.payload.projectile);
                    if (!shot) {
                        break;
                    }
                    scene.push({
                        type: "PROJECTILE_IMPACT",
                        projectileKey: projectileKeyForId(shot.id),
                        kind: shot.definition.id,
                        position,
                        target: target && anchor(target, position),
                    });
                } else if (isContentEvent(event, modeTransition)) {
                    animation?.cues.push({
                        type: "MODE_TRANSITION",
                        mode: event.payload.mode,
                        unitKey: unitKeyForId(event.payload.host.id),
                        timeSeconds,
                    });
                } else if (
                    isContentEvent(event, attackStarted) ||
                    isContentEvent(event, actionStarted)
                ) {
                    const { execution, actionId, mode, variant, timeFactor } = event.payload;
                    if (!animation) {
                        break;
                    }
                    animation.attacks.set(execution.host, execution);
                    const start = {
                        actionId,
                        mode,
                        variant,
                        timeFactor,
                        unitKey: unitKeyForId(execution.host.id),
                        timeSeconds,
                    };
                    animation.cues.push(
                        isContentEvent(event, attackStarted)
                            ? {
                                  ...start,
                                  type: "ATTACK_STARTED",
                                  normalAttack: event.payload.normalAttack,
                                  hasBegin: event.payload.beginUntilTick !== null,
                              }
                            : { ...start, type: "ACTION_STARTED" },
                    );
                } else if (isContentEvent(event, actionBodyStarted)) {
                    const { execution, actionId, normalAttack, timeFactor } = event.payload;
                    if (animation?.attacks.get(execution.host) === execution) {
                        animation.cues.push({
                            type: "ATTACK_BODY_STARTED",
                            actionId,
                            normalAttack,
                            unitKey: unitKeyForId(execution.host.id),
                            timeSeconds,
                            timeFactor,
                        });
                    }
                } else if (isContentEvent(event, skillStageStarted)) {
                    const { activation, index } = event.payload;
                    animation?.cues.push({
                        type: "SKILL_STAGE_STARTED",
                        index,
                        unitKey: unitKeyForId(activation.host.id),
                        timeSeconds,
                    });
                } else if (
                    isContentEvent(event, skillStartupStarted) ||
                    isContentEvent(event, skillStartupEnded)
                ) {
                    animation?.cues.push({
                        type:
                            event.key === skillStartupStarted
                                ? "SKILL_STARTUP_STARTED"
                                : "SKILL_STARTUP_ENDED",
                        unitKey: unitKeyForId(event.payload.execution.host.id),
                        timeSeconds,
                    });
                } else {
                    const projected = content?.event?.(event, anchor);
                    if (projected) {
                        scene.push(projected);
                    }
                }
                break;
            }
            default:
                event satisfies never;
        }
    }

    return scene;
}
