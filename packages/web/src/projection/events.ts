import {
    isContentEvent,
    type ContentEvent,
    type State as BattleState,
} from "arkbattle/core/battle/index.js";
import { cardForUnit } from "arkbattle/core/battle/deployment/index.js";
import type { Ref } from "arkbattle/core/common/ref.js";
import { ref as projectileRef, type Projectile } from "arkbattle/core/projectile/index.js";
import { secondsToTicks, TICKS_PER_SECOND } from "arkbattle/core/tick.js";
import { ref as unitRef, type Unit } from "arkbattle/core/unit/index.js";

import { isPresent } from "arkbattle/core/unit/capability/presence/index.js";
import {
    actionBodyStarted,
    actionStarted,
    attackStarted,
    attackSessionEnded,
    skillStageStarted,
    skillStartupEnded,
    skillStartupStarted,
} from "arkbattle/content/common/actions/event.js";
import { projectAction, skillTime, type AnimationTrack } from "./animation.js";
import type { PresentationModule } from "./presentations.js";
import {
    projectileImpact,
    projectileLaunched,
} from "arkbattle/content/common/projectiles/event.js";
import type { SceneEvent, UnitAnchor, WorldCoord } from "../scene/index.js";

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
    readonly modules?: ReadonlyMap<string, PresentationModule>;
    readonly transition?: NonNullable<PresentationModule["transition"]>;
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

export function projectEvents(
    battle: BattleState,
    content?: ContentPresentation,
    animation?: AnimationTrack,
    hudStarts?: WeakMap<Ref<Unit>, number>,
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
                const hud = unit && content?.modules?.get(unit.definition.id)?.giantBossHud;
                if (hud) {
                    hudStarts?.set(event.unit, event.tick + secondsToTicks(hud.delaySeconds));
                }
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
            case "ACTION_FINISHED":
            case "ACTION_CANCELLED": {
                const owner = animation?.find(event.execution);
                const unitKey = unitKeyForId(event.execution.host.id);
                if (owner !== undefined) {
                    animation?.cues.push({ type: event.type, owner, unitKey, timeSeconds });
                }
                if (event.type === "ACTION_RELEASED") {
                    scene.push({ type: "UNIT_ACTION_RELEASED", unitKey });
                }
                break;
            }
            case "SKILL_ACTIVATED":
            case "SKILL_ENDED": {
                if (animation) {
                    const timing = {
                        unitKey: unitKeyForId(event.activation.host.id),
                        timeSeconds,
                        owner: animation.owner(event.activation),
                    };
                    if (event.type === "SKILL_ACTIVATED") {
                        const activation = event.activation.get(battle);
                        const unit = event.activation.host.get(battle);
                        animation.cues.push({
                            ...timing,
                            type: event.type,
                            ...(unit &&
                                activation && {
                                    channelTime: skillTime(battle, unit, activation, content),
                                }),
                        });
                    } else {
                        animation.cues.push({ ...timing, type: event.type, end: event.end });
                    }
                }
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
            }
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
                } else if (isContentEvent(event, attackSessionEnded)) {
                    animation?.cues.push({
                        type: "ATTACK_SESSION_ENDED",
                        actionId: event.payload.actionId,
                        unitKey: unitKeyForId(event.payload.host.id),
                        timeSeconds,
                    });
                } else if (
                    isContentEvent(event, attackStarted) ||
                    isContentEvent(event, actionStarted)
                ) {
                    if (!animation) {
                        break;
                    }
                    const start = {
                        ...projectAction(battle, animation, event.payload, content),
                        unitKey: unitKeyForId(event.payload.execution.host.id),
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
                    const owner = animation?.find(execution);
                    if (owner !== undefined) {
                        animation?.cues.push({
                            owner,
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
                        owner: animation.owner(activation),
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
                        owner: animation.owner(event.payload.execution),
                        unitKey: unitKeyForId(event.payload.execution.host.id),
                        timeSeconds,
                    });
                } else {
                    const transition = animation && content?.transition?.(event);
                    if (transition) {
                        animation.cues.push({
                            type: "MODE_TRANSITION",
                            mode: transition.mode,
                            unitKey: unitKeyForId(transition.host.id),
                            timeSeconds,
                        });
                    }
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
