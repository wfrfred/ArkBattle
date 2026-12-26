import { isContentEvent, type State as BattleState } from "arkbattle/core/battle/index.js";
import { cardForUnit } from "arkbattle/core/battle/deployment/index.js";
import type { Ref } from "arkbattle/core/common/ref.js";
import { ref as projectileRef, type Projectile } from "arkbattle/core/projectile/index.js";
import { ref as unitRef, type Unit } from "arkbattle/core/unit/index.js";
import { hasAction } from "arkbattle/core/unit/capability/action/index.js";
import {
    type ActionStart,
    actionBodyStarted,
    actionStarted,
    attackImpact,
    attackStarted,
    attackSessionEnded,
    healingImpact,
    skillStageStarted,
    skillStartupEnded,
    skillStartupStarted,
} from "arkbattle/content/common/actions/event.js";
import { isInSession } from "arkbattle/content/common/actions/session.js";
import {
    projectileImpact,
    projectileLaunched,
} from "arkbattle/content/common/projectiles/event.js";
import type { BoardPresentation } from "../presentation/board.js";
import type { BoardSnapshot, UnitAnchor, WorldCoord } from "../scene/index.js";
import { displayAmount } from "./amount.js";
import { projectileKeyForId, projectUnitAnchor, unitKeyForId } from "./battle.js";
import type {
    ContentPresentation,
    PresentationModule,
    PresentationOutput,
} from "./presentations.js";
import type { UnitPlayback } from "./unit-playback.js";
import type { EffectProjection } from "./effects.js";

export interface ActionContext {
    readonly unit: Unit;
    readonly active: boolean;
    readonly restoring: boolean;
    readonly released?: boolean;
    readonly nextTrigger?: number;
    readonly target: () => UnitAnchor;
}

export function startAction(
    battle: BattleState,
    track: UnitPlayback | undefined,
    start: ActionStart & {
        readonly normalAttack?: boolean;
        readonly beginUntilTick?: number | null;
    },
    module: PresentationModule | undefined,
    context: ActionContext & { readonly startedAtSeconds: number },
    effects?: EffectProjection,
): void {
    const { execution, actionId, variant, normalAttack } = start;
    const { unit, active, startedAtSeconds, restoring } = context;
    const state = hasAction(unit) ? unit.action.actions.get(actionId)?.state : undefined;
    const selected = module?.actionMode?.(start);
    const mode = selected === undefined ? (module?.mode?.(battle, unit) ?? null) : selected;
    track?.start(
        execution,
        {
            actionId,
            variant,
            session: !!state && isInSession(state),
            endOnRelease: module?.endOnRelease?.(start) ?? false,
            ...(normalAttack !== undefined && { normalAttack }),
        },
        {
            mode,
            active,
            factor: start.timeFactor,
            begin: start.beginUntilTick !== null,
            startedAtSeconds,
            restoring,
        },
    );
    effects?.start(start, mode, context);
}

function eventIndex(battle: BattleState, events: BattleState["events"]) {
    const removed = new Map<Ref<Unit>, Unit>();
    const ended = new Map<Ref<Projectile>, Projectile>();
    for (const event of events) {
        if (event.type === "UNIT_REMOVED") {
            removed.set(unitRef(event.unit), event.unit);
        }
        if (event.type === "PROJECTILE_ENDED") {
            ended.set(projectileRef(event.projectile), event.projectile);
        }
    }
    return {
        unit: (host: Ref<Unit>) => host.get(battle) ?? removed.get(host),
        projectile: (ref: Ref<Projectile>) => ref.get(battle) ?? ended.get(ref),
    };
}

export function projectEvents(
    battle: BattleState,
    events: BattleState["events"],
    view: BoardPresentation,
    previous: BoardSnapshot,
    tracks: Map<string, UnitPlayback>,
    ensure: (key: string) => void,
    content?: ContentPresentation,
    effects?: EffectProjection,
): void {
    const { unit, projectile } = eventIndex(battle, events);
    const prior = new Map(previous.units.map((u) => [u.key, u]));
    const active = new Set(previous.units.filter((u) => u.skill?.activation).map((u) => u.key));
    const supports = new Set(
        previous.units
            .filter((u) => u.present && u.occupancySlot === "SUPPORT" && u.tile)
            .map((u) => String(u.tile)),
    );
    const keyOf = (host: Ref<Unit>) => unitKeyForId(host.id);
    const track = (host: Ref<Unit>) => tracks.get(keyOf(host));
    const anchor = (host: Ref<Unit>, position: WorldCoord): UnitAnchor => {
        const target = unit(host);
        const at = target ? projectUnitAnchor(target, position) : prior.get(keyOf(host));
        if (!at) {
            return {
                key: keyOf(host),
                position,
                side: "NEUTRAL",
                layer: "GROUND",
                role: "OTHER",
                tile: null,
                occupancySlot: null,
            };
        }
        const clip = track(host)?.clip;
        const supported =
            at.occupancySlot === "OCCUPANT" && at.tile !== null && supports.has(String(at.tile));
        return {
            ...at,
            position,
            ...(clip && { clip }),
            ...(at.occupancySlot === "OCCUPANT" && { supported }),
        };
    };

    const output: PresentationOutput = {
        transition(host, mode) {
            track(host)?.transition(mode);
        },
        effect(host, position, effect) {
            view.emit({
                source: "prefab",
                key: effect,
                position,
                target: anchor(host, position),
                mount: "root",
            });
        },
    };
    for (const event of events) {
        switch (event.type) {
            case "UNIT_ENTERED": {
                if (track(event.unit) && cardForUnit(battle, event.unit)) {
                    track(event.unit)?.deploy();
                }
                const at = anchor(event.unit, event.position);
                if (at.occupancySlot === "SUPPORT" && at.tile) {
                    supports.add(String(at.tile));
                }
                effects?.lifecycle("start", at);
                break;
            }
            case "UNIT_REMOVED": {
                const host = unitRef(event.unit);
                const key = keyOf(host);
                const before = prior.get(key);
                const at = anchor(host, event.unit.position);
                if (at.occupancySlot === "SUPPORT" && at.tile) {
                    supports.delete(String(at.tile));
                }
                const died = event.reason === "DEATH";
                if (died) {
                    effects?.lifecycle("dead", at);
                }
                const show = track(host)?.dispose(died);
                view.remove(
                    key,
                    show && before
                        ? { ...before, ...at, key, attackPulse: 0, hitFlash: 0 }
                        : undefined,
                );
                tracks.delete(key);
                break;
            }
            case "UNIT_DISAPPEARED": {
                const key = keyOf(event.unit);
                track(event.unit)?.dispose();
                tracks.delete(key);
                view.remove(key);
                break;
            }
            case "UNIT_APPEARED":
                ensure(keyOf(event.unit));
                view.relocate(keyOf(event.unit), event.position);
                break;
            case "UNIT_RELOCATED":
                view.relocate(keyOf(event.unit), event.to);
                break;
            case "DAMAGE":
            case "HEAL": {
                const damage = event.type === "DAMAGE";
                const { position, amount } = event;
                if (position === null || (!damage && amount <= 0)) {
                    break;
                }
                const tone = damage ? event.damageType : "HEAL";
                if (damage && event.cancelReason === null) {
                    view.hit(keyOf(event.target));
                }
                if (amount > 0) {
                    const target = anchor(event.target, position);
                    const key =
                        tone === "HEAL" || tone === "ARTS"
                            ? tone
                            : target.side === "ALLY"
                              ? "ENEMY"
                              : "PHYSICAL";
                    view.emit({ source: "hits", key, position, target, mount: "hit" });
                }
                const text =
                    damage && event.cancelReason
                        ? event.cancelReason
                        : amount === 0
                          ? "0"
                          : `${damage ? "-" : "+"}${displayAmount(amount)}`;
                view.float(position, text, tone);
                break;
            }
            case "BARRIER_ABSORBED":
                view.float(event.position, `BARRIER -${displayAmount(event.amount)}`, "BARRIER");
                break;
            case "ELEMENTAL_INJURY":
            case "ELEMENTAL_INJURY_HEALED":
                if (event.amount > 0) {
                    const injury = event.type === "ELEMENTAL_INJURY";
                    view.float(
                        event.position,
                        `EP ${injury ? "-" : "+"}${displayAmount(event.amount)}`,
                        injury ? "ELEMENTAL" : "HEAL",
                    );
                }
                break;
            case "ELEMENTAL_BURST":
                view.float(event.position, event.elementType + " BURST", "BURST");
                break;
            case "ACTION_RELEASED":
            case "ACTION_FINISHED":
            case "ACTION_CANCELLED":
                if (event.type === "ACTION_RELEASED") {
                    const current = unit(event.execution.host);
                    if (current) {
                        effects?.release(
                            event.execution,
                            event.triggerIndex,
                            anchor(event.execution.host, current.position),
                        );
                    }
                    view.pulse(keyOf(event.execution.host));
                } else {
                    effects?.end(event.execution, event.type === "ACTION_CANCELLED");
                }
                track(event.execution.host)?.end(event.execution, event.type);
                break;
            case "SKILL_ACTIVATED": {
                const host = event.activation.host;
                const current = unit(host);
                const mode =
                    current &&
                    content?.modules?.get(current.definition.id)?.mode?.(battle, current);
                active.add(keyOf(host));
                track(host)?.activate(event.activation, mode ?? null);
                const at = anchor(host, event.position);
                if (current) {
                    effects?.activate(event.activation, current.definition.id, event.skillId, at);
                }
                if (at.side === "ALLY") {
                    view.float(event.position, "SKILL", "SKILL");
                }
                break;
            }
            case "SKILL_ENDED":
                if (event.end === "CANCELLED") {
                    effects?.cancel(event.activation);
                }
                active.delete(keyOf(event.activation.host));
                track(event.activation.host)?.endSkill(event.activation, event.end === "CANCELLED");
                break;
            case "PROJECTILE_ENDED":
                if (event.reason === "ARRIVED") {
                    view.emit({
                        source: "projectileArrivals",
                        key: event.projectile.definition.id,
                        position: event.projectile.position,
                        target: null,
                        mount: "root",
                    });
                }
                view.endProjectile(projectileKeyForId(event.projectile.id));
                break;
            case "CONTENT": {
                if (isContentEvent(event, projectileLaunched)) {
                    const { source, position, target, destination } = event.payload;
                    const shot = projectile(event.payload.projectile);
                    if (shot) {
                        view.emit({
                            source: "projectileStarts",
                            key: shot.definition.id,
                            position,
                            target: source && anchor(source, position),
                            mount: "root",
                        });
                        view.emit({
                            source: "projectileTargetStarts",
                            key: shot.definition.id,
                            position: destination,
                            target: target && anchor(target, destination),
                            mount: "hit",
                        });
                        const capture = view.launch(
                            projectileKeyForId(shot.id),
                            position,
                            source && anchor(source, position),
                        );
                        if (source) {
                            track(source)?.launch(capture);
                        }
                    }
                } else if (isContentEvent(event, projectileImpact)) {
                    const { position, target } = event.payload;
                    const shot = projectile(event.payload.projectile);
                    if (shot) {
                        view.emit({
                            source: "projectileHits",
                            key: shot.definition.id,
                            position,
                            target: target && anchor(target, position),
                            mount: "hit",
                        });
                    }
                } else if (
                    isContentEvent(event, attackImpact) ||
                    isContentEvent(event, healingImpact)
                ) {
                    const { execution, target, position } = event.payload;
                    const owner = unit(execution.host);
                    if (effects && owner) {
                        effects.impact(
                            event.payload,
                            event.key === healingImpact,
                            owner,
                            active.has(keyOf(execution.host)),
                            anchor(target, position),
                            event.tick,
                        );
                    }
                } else if (isContentEvent(event, attackSessionEnded)) {
                    track(event.payload.host)?.endSession(event.payload.actionId);
                } else if (
                    isContentEvent(event, attackStarted) ||
                    isContentEvent(event, actionStarted)
                ) {
                    const host = event.payload.execution.host;
                    const current = track(host);
                    const owner = unit(host);
                    if ((current || effects) && owner) {
                        startAction(
                            battle,
                            current,
                            event.payload,
                            content?.modules?.get(owner.definition.id),
                            {
                                unit: owner,
                                active: active.has(keyOf(host)),
                                startedAtSeconds: current?.time ?? 0,
                                restoring: false,
                                target: () => anchor(host, owner.position),
                            },
                            effects,
                        );
                    }
                } else if (isContentEvent(event, actionBodyStarted)) {
                    const { execution, timeFactor } = event.payload;
                    track(execution.host)?.body(execution, timeFactor);
                } else if (isContentEvent(event, skillStageStarted)) {
                    const { activation, index } = event.payload;
                    track(activation.host)?.stage(activation, index);
                } else if (isContentEvent(event, skillStartupStarted)) {
                    const { execution } = event.payload;
                    track(execution.host)?.startup(execution);
                } else if (isContentEvent(event, skillStartupEnded)) {
                    const { execution } = event.payload;
                    track(execution.host)?.endSkill(execution, false, true);
                }
                content?.dispatch?.(event, output, battle);
                break;
            }
            default:
                event satisfies never;
        }
    }
}
