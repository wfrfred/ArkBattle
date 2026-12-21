import type { State as BattleState } from "arkbattle/core/battle/index.js";
import type { Ref } from "arkbattle/core/common/ref.js";
import { TICKS_PER_SECOND } from "arkbattle/core/tick.js";
import { get as getTile, type Map as BattlefieldMap } from "arkbattle/core/battlefield/map/map.js";
import { includesMode } from "arkbattle/core/battlefield/map/navigation.js";
import type { Terrain } from "arkbattle/core/battlefield/map/terrain.js";
import {
    all as allUnits,
    ref as unitRef,
    type Definition as UnitDefinition,
    type Unit,
} from "arkbattle/core/unit/index.js";
import {
    hasSide,
    hasProfessionDefinition,
    hasRankDefinition,
} from "arkbattle/core/unit/capability/classification/index.js";
import { hasVitality, resolveMaxHp } from "arkbattle/core/unit/capability/vitality/index.js";
import {
    canActivate,
    hasSkill,
    hasSp,
    ref as skillRef,
    startupExecution,
    type Trigger,
} from "arkbattle/core/unit/capability/skill/index.js";
import {
    currentType as currentElementType,
    getRecovery,
    hasElemental,
    resolveMaxEp,
} from "arkbattle/core/unit/capability/elemental/index.js";
import { hasOccupancy } from "arkbattle/core/unit/capability/occupancy/index.js";
import { hasFacing } from "arkbattle/core/unit/capability/facing/index.js";
import { hasLayer, resolveType } from "arkbattle/core/unit/capability/layer/index.js";
import { isPresent } from "arkbattle/core/unit/capability/presence/index.js";
import { hasHitbox } from "arkbattle/core/unit/capability/hitbox/capability.js";
import { forHost } from "arkbattle/core/effect/index.js";
import {
    isBound,
    isCold,
    isDisarmed,
    isForceDisarmed,
    isFrozen,
    isSilenced,
    isSluggish,
    isStunned,
} from "arkbattle/core/effects/abnormal/index.js";
import { isEffectiveEffect } from "arkbattle/core/effects/abnormal/rules.js";
import { liftoff } from "arkbattle/core/effects/liftoff.js";
import {
    damageBlockOnce,
    healFree,
    isInvincible,
    isBarrier,
} from "arkbattle/core/effects/protection/index.js";
import { camouflage, invisible } from "arkbattle/core/effects/visibility.js";
import { all as allProjectiles, resolveTarget } from "arkbattle/core/projectile/index.js";
import { groundAreaOf } from "arkbattle/content/common/projectiles/area.js";
import * as terrains from "arkbattle/content/terrain/definition.js";
import type { ContentPresentation } from "./presentations.js";
import { displayAmount } from "./amount.js";
import type {
    ActivationView,
    BoardMapView,
    BoardSnapshot,
    ProjectileSnapshot,
    SkillView,
    TerrainKind,
    TileView,
    UnitAnchor,
    UnitRole,
    UnitSnapshot,
    UnitStatus,
    UnitVisualKind,
} from "../scene/index.js";

export type UnitLabelResolver = (definitionId: string) => string;

/** Content scheduling is still automatic from the player's perspective. */
export function projectSkillTrigger(trigger: Trigger | undefined): SkillView["trigger"] {
    return trigger === "CONTENT" ? "AUTO" : (trigger ?? null);
}

function terrainKind(terrain: Terrain): TerrainKind {
    if (terrain.definition === terrains.normal) {
        return "NORMAL";
    }
    if (terrain.definition === terrains.hole) {
        return "HOLE";
    }
    if (terrain.definition === terrains.infection) {
        return "INFECTION";
    }
    if (terrain.definition === terrains.mire) {
        return "MIRE";
    }
    if (terrain.definition === terrains.deepsea) {
        return "DEEPSEA";
    }
    if (terrain.definition === terrains.smog) {
        return "SMOG";
    }
    if (terrain.definition === terrains.grassland) {
        return "GRASSLAND";
    }
    if (terrain.definition === terrains.speedup) {
        return "SPEEDUP";
    }

    return "OTHER";
}

const linkedProjectiles = new Set(["projectile_enemy_achunt_ray", "projectile_enemy_acfnca"]);

const visualKinds = new Map<string, UnitVisualKind>([
    ["enemy_9016_acstmr", "PROJECTILE"],
    ["trap_1105_accrate", "CRATE"],
    ["trap_1106_achplat", "PLATFORM"],
]);

function unitRole(definition: UnitDefinition): UnitRole {
    if (!hasProfessionDefinition(definition)) {
        return hasRankDefinition(definition) ? "ENEMY" : "OTHER";
    }
    const { base } = definition.profession;
    if (base === "TOKEN") {
        return "SUMMON";
    }
    return base === "TRAP" ? "DEVICE" : "OPERATOR";
}

export function projectUnitAppearance(
    definition: UnitDefinition,
    content?: ContentPresentation,
): Pick<UnitSnapshot, "role" | "visualKind" | "profession" | "rank" | "bodyEffect"> {
    const role = unitRole(definition);
    const bodyEffect = content?.bodyEffects?.get(definition.id);
    return {
        role,
        ...(bodyEffect && { bodyEffect }),
        visualKind: visualKinds.get(definition.id) ?? role,
        profession:
            role === "OPERATOR" && hasProfessionDefinition(definition)
                ? definition.profession.base
                : null,
        rank: hasRankDefinition(definition) ? definition.rank.value : null,
    };
}

export function projectMap(map: BattlefieldMap): BoardMapView {
    const tiles: TileView[] = [];

    for (let row = 0; row < map.rows; row++) {
        for (let col = 0; col < map.columns; col++) {
            const tile = getTile(map, [col, row])!;
            tiles.push({
                col,
                row,
                // Devices such as shooting platforms supply their own surface geometry.
                elevation: tile.definition.initial.elevation,
                placement: tile.state.placement,
                terrain: terrainKind(tile.definition.terrain),
                allowsBlocking: tile.state.allowsBlocking,
                walkable: includesMode(tile.state.passability, "WALK"),
                walkCost: tile.state.walkCost,
            });
        }
    }

    return {
        rows: map.rows,
        columns: map.columns,
        tiles,
        markers: map.markers.map((marker) => ({
            type: marker.type,
            position: [marker.position[0], marker.position[1]],
        })),
    };
}

function unitRadius(unit: Unit): number {
    if (!hasHitbox(unit)) {
        return 0.28;
    }

    const { shape } = unit.definition.hitbox;
    if (shape.type === "CIRCLE") {
        return Math.max(0.18, shape.radius);
    }
    if (shape.type === "CAPSULE") {
        return Math.max(0.18, shape.radius + shape.halfLength * 0.5);
    }

    return Math.max(0.24, Math.min(shape.halfExtents[0], shape.halfExtents[1]));
}

export type FlagStatusKind = Exclude<UnitStatus["kind"], "BARRIER">;

const standardStatuses = [
    ["STUN", isStunned],
    ["BIND", isBound],
    ["SLUGGISH", isSluggish],
    ["COLD", isCold],
    ["FROZEN", isFrozen],
    ["SILENCE", isSilenced],
    ["DISARM", isDisarmed],
    ["DISARM", isForceDisarmed],
    ["INVINCIBLE", isInvincible],
] as const;

const effectFlags = new Map<string, FlagStatusKind>([
    [liftoff.id, "LIFTOFF"],
    [invisible.id, "INVISIBLE"],
    [camouflage.id, "CAMOUFLAGE"],
    [healFree.id, "HEAL_FREE"],
    [damageBlockOnce().id, "SHIELD"],
]);

function collectStatuses(
    battle: BattleState,
    unit: Unit,
    content?: ContentPresentation,
): readonly UnitStatus[] {
    const host = unitRef(unit);
    const effects = forHost(battle, host);
    if (!effects.some((effect) => effect.lifecycle === "ACTIVE")) {
        return [];
    }

    const flags = new Set<FlagStatusKind>();
    let barrierTotal = 0;

    for (const [kind, active] of standardStatuses) {
        if (active(battle, host)) {
            flags.add(kind);
        }
    }

    for (const effect of effects) {
        const kind =
            effectFlags.get(effect.definition.id) ??
            content?.effectFlags?.get(effect.definition.id);
        if (kind !== undefined) {
            if (isEffectiveEffect(battle, effect)) {
                flags.add(kind);
            }
        } else if (
            isBarrier(effect) &&
            effect.state.amount > 0 &&
            isEffectiveEffect(battle, effect)
        ) {
            barrierTotal += effect.state.amount;
        }
    }

    const statuses: UnitStatus[] = [...flags].map((kind) => ({ kind }));
    if (barrierTotal > 0) {
        statuses.push({ kind: "BARRIER", amount: displayAmount(barrierTotal) });
    }

    return statuses;
}

export function projectUnitLayer(unit: Unit): UnitAnchor["layer"] | null {
    return hasLayer(unit) ? resolveType(unit) : null;
}

function unitLocation(unit: Unit, position = unit.position) {
    const occupant = hasOccupancy(unit) ? unit : null;
    return {
        key: unitKeyForId(unit.ref.id),
        definitionId: unit.definition.id,
        deployDirection: occupant?.occupancy.direction ?? null,
        horizontalFacing: hasFacing(unit) ? unit.facing.direction : null,
        position,
        layer: projectUnitLayer(unit) ?? "GROUND",
        side: hasSide(unit) ? unit.side.value : "NEUTRAL",
        tile: occupant?.occupancy.tile ?? null,
        occupancySlot: occupant?.definition.occupancy.slot ?? null,
    } satisfies Omit<UnitAnchor, "role">;
}

export function projectUnitAnchor(unit: Unit, position: UnitAnchor["position"]): UnitAnchor {
    return { ...unitLocation(unit, position), role: unitRole(unit.definition) };
}

export function unitKeyForId(id: number): string {
    return `unit:${id}`;
}

export function projectileKeyForId(id: number): string {
    return `proj:${id}`;
}

/**
 * Pure, stateless conversion from a single ArkBattle BattleState into a
 * renderer-agnostic BoardSnapshot. Does not interpolate or hold visual timers.
 */
export function projectBattleSnapshot(
    battle: BattleState,
    resolveLabel: UnitLabelResolver,
    content?: ContentPresentation,
): BoardSnapshot {
    return projectSnapshot(battle, resolveLabel, content);
}

export function projectSnapshot(
    battle: BattleState,
    resolveLabel: UnitLabelResolver,
    content?: ContentPresentation,
    hudStarts?: WeakMap<Ref<Unit>, number>,
): BoardSnapshot {
    const units: UnitSnapshot[] = [];

    for (const unit of allUnits(battle)) {
        if (unit.lifecycle !== "ACTIVE") {
            continue;
        }

        const hp = hasVitality(unit)
            ? {
                  current: unit.vitality.health.hp,
                  max: resolveMaxHp(unit.definition.vitality, unit.vitality),
                  ...(content?.alwaysShowHp?.has(unit.definition.id) && { alwaysShow: true }),
              }
            : null;

        let skill: UnitSnapshot["skill"] = null;
        if (hasSkill(unit)) {
            const activationDef = unit.skill.definition.activation;
            const active = unit.skill.activation;
            const recovery = unit.skill.sp?.recovery;
            let activation: ActivationView | null = null;
            if (active?.lifecycle === "ACTIVE") {
                const duration = active.duration;
                switch (duration.type) {
                    case "TIME":
                        activation = {
                            type: "TIME",
                            remainingTicks: Math.max(0, duration.endsAtTick - battle.tick),
                            totalTicks: duration.endsAtTick - active.startedAtTick,
                        };
                        break;
                    case "AMMO":
                        activation = {
                            type: "AMMO",
                            remaining: duration.remaining,
                            initial: duration.initial,
                        };
                        break;
                    case "INFINITE":
                        activation = { type: "INFINITE" };
                        break;
                }
            }
            skill = {
                sp: hasSp(unit)
                    ? {
                          current: unit.skill.sp.value,
                          max: unit.skill.definition.sp.capacity,
                          ...(recovery && {
                              recoveryProgress: 1 - recovery.remainingTicks / recovery.periodTicks,
                          }),
                          ...(content?.spAsAmmo?.has(unit.definition.id) && { asAmmo: true }),
                          requirement: activationDef?.requirement ?? null,
                          cost: activationDef?.cost ?? null,
                      }
                    : null,
                activation,
                startup: startupExecution(unit) !== null,
                canActivate: canActivate(battle, skillRef(unit.skill), null),
                trigger: projectSkillTrigger(activationDef?.trigger),
            };
        }

        let ep: UnitSnapshot["ep"] = null;
        if (hasElemental(unit)) {
            const recovery = getRecovery(unit);
            if (recovery !== null) {
                ep = {
                    phase: "BURST",
                    type: recovery.type,
                    remaining: Math.max(0, recovery.durationTicks - recovery.elapsedTicks),
                    duration: recovery.durationTicks,
                };
            } else {
                const max = resolveMaxEp(battle, unit);
                const type = currentElementType(unit, max);
                if (type !== undefined) {
                    ep = { phase: "INJURY", type, current: unit.elemental.ep[type], max };
                }
            }
        }

        const loopEffects = content?.loopEffects?.(battle, unit);
        const presentation = content?.modules?.get(unit.definition.id);
        const bodyEffect = presentation?.bodyEffect?.(battle, unit);
        const hud = presentation?.giantBossHud;
        const start = hud && hudStarts?.get(unitRef(unit));
        units.push({
            ...(loopEffects?.length && { loopEffects }),
            ...(hud && {
                giantBossHud: {
                    offset: hud.offset,
                    scaleX: hud.scaleX,
                    ...(start !== undefined && {
                        elapsedSeconds: (battle.tick - start) / TICKS_PER_SECOND,
                    }),
                },
            }),
            id: unit.ref.id,
            label: resolveLabel(unit.definition.id),
            ...unitLocation(unit),
            ...projectUnitAppearance(unit.definition, content),
            ...(bodyEffect && { bodyEffect }),
            present: isPresent(unit),
            radius: unitRadius(unit),
            hp,
            skill,
            ep,
            statuses: collectStatuses(battle, unit, content),
            draggable: false,
        });
    }

    const projectiles: ProjectileSnapshot[] = [];

    for (const projectile of allProjectiles(battle)) {
        if (projectile.lifecycle !== "ACTIVE") {
            continue;
        }

        const target = resolveTarget(battle, projectile);
        const area = groundAreaOf(projectile);
        projectiles.push({
            key: projectileKeyForId(projectile.id),
            position: projectile.position,
            side: projectile.side,
            kind: projectile.definition.id,
            ...(area &&
                battle.tick >= area.startsAtTick && {
                    area: {
                        startedAtSeconds: area.startsAtTick / TICKS_PER_SECOND,
                        origins: area.origins,
                    },
                }),
            ...(linkedProjectiles.has(projectile.definition.id) && { linked: true }),
            ...(target && { targetKey: unitKeyForId(target.id) }),
        });
    }

    return {
        tick: battle.tick,
        map: projectMap(battle.battlefield.map),
        units,
        projectiles,
    };
}
