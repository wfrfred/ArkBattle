import type { State as BattleState } from "arkbattle/core/battle/index.js";
import { get as getTile, type Map as BattlefieldMap } from "arkbattle/core/battlefield/map/map.js";
import type { Terrain } from "arkbattle/core/battlefield/map/terrain.js";
import { all as allUnits, ref as unitRef, type Unit } from "arkbattle/core/unit/index.js";
import {
    hasSide,
    hasProfession,
    hasRank,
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
    bind,
    coldForEnemy,
    coldForAlly,
    frozenDefinitions,
    disarm,
    silence,
    sluggish,
    stun,
    coldImmunity,
    hasImmunity,
} from "arkbattle/core/effects/abnormal/index.js";
import { liftoff } from "arkbattle/core/effects/liftoff.js";
import {
    BARRIER,
    healFree,
    invincible,
    isBarrier,
} from "arkbattle/core/effects/protection/index.js";
import { camouflage, invisible } from "arkbattle/core/effects/visibility.js";
import { all as allProjectiles } from "arkbattle/core/projectile/index.js";
import {
    SHIELD as MUDROCK_SHIELD,
    isMudrockShield,
} from "arkbattle/content/operators/defender/juggernaut/mudrock/talent.js";
import { MACHINE_SHIELD } from "arkbattle/content/operators/supporter/artificer/roberta/summons/machine/effect.js";
import * as terrains from "arkbattle/content/terrain/definition.js";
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

const DEVICE_VISUAL_KINDS: Readonly<Record<string, UnitVisualKind>> = {
    trap_1105_accrate: "CRATE",
    trap_1106_achplat: "PLATFORM",
};

function resolveVisualKind(unit: Unit, role: UnitRole): UnitVisualKind {
    if (role === "OPERATOR") {
        return "OPERATOR";
    }
    if (role === "ENEMY") {
        return "ENEMY";
    }
    if (role === "SUMMON") {
        return "SUMMON";
    }
    if (role === "DEVICE") {
        return DEVICE_VISUAL_KINDS[unit.definition.id] ?? "DEVICE";
    }

    return "OTHER";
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
                walkable:
                    tile.state.passability === "ALL" || tile.state.passability === "WALK_ONLY",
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

type FlagStatusKind = Exclude<UnitStatus["kind"], "BARRIER">;

const frozenIds = new Set(frozenDefinitions.map((definition) => definition.id));

function collectStatuses(battle: BattleState, unit: Unit): readonly UnitStatus[] {
    const flags = new Set<FlagStatusKind>();
    let barrierTotal = 0;

    for (const effect of forHost(battle, unitRef(unit))) {
        if (effect.lifecycle !== "ACTIVE") {
            continue;
        }
        switch (effect.definition.id) {
            case stun.id:
                flags.add("STUN");
                break;
            case bind.id:
                flags.add("BIND");
                break;
            case sluggish.id:
                flags.add("SLUGGISH");
                break;
            case coldForEnemy.id:
            case coldForAlly.id:
                if (!hasImmunity(battle, unitRef(unit), coldImmunity)) {
                    flags.add("COLD");
                }
                break;
            case silence.id:
                flags.add("SILENCE");
                break;
            case disarm.id:
                flags.add("DISARM");
                break;
            case liftoff.id:
                flags.add("LIFTOFF");
                break;
            case invincible.id:
                flags.add("INVINCIBLE");
                break;
            case invisible.id:
                flags.add("INVISIBLE");
                break;
            case camouflage.id:
                flags.add("CAMOUFLAGE");
                break;
            case healFree.id:
                flags.add("HEAL_FREE");
                break;
            case MUDROCK_SHIELD: {
                if (isMudrockShield(effect) && effect.state.layers > 0) {
                    flags.add("SHIELD");
                }
                break;
            }
            case MACHINE_SHIELD:
                flags.add("SHIELD");
                break;
            case BARRIER: {
                if (isBarrier(effect) && effect.state.amount > 0) {
                    barrierTotal += effect.state.amount;
                }
                break;
            }
            default:
                if (frozenIds.has(effect.definition.id)) {
                    flags.add("FROZEN");
                }
        }
    }

    const statuses: UnitStatus[] = [...flags].map((kind) => ({ kind }));
    if (barrierTotal > 0) {
        statuses.push({ kind: "BARRIER", amount: Math.round(barrierTotal) });
    }

    return statuses;
}

function unitRole(unit: Unit): UnitRole {
    if (!hasProfession(unit)) {
        return hasRank(unit) ? "ENEMY" : "OTHER";
    }
    const { base } = unit.definition.profession;
    if (base === "TOKEN") {
        return "SUMMON";
    }
    return base === "TRAP" ? "DEVICE" : "OPERATOR";
}

export function projectUnitAnchor(unit: Unit): Required<UnitAnchor> {
    return {
        key: unitKeyForId(unit.ref.id),
        definitionId: unit.definition.id,
        deployDirection: hasOccupancy(unit) ? unit.occupancy.direction : null,
        horizontalFacing: hasFacing(unit) ? unit.facing.direction : null,
        position: unit.position,
        layer: hasLayer(unit) ? resolveType(unit) : "GROUND",
        role: unitRole(unit),
        side: hasSide(unit) ? unit.side.value : "NEUTRAL",
        tile: hasOccupancy(unit) ? unit.occupancy.tile : null,
        occupancySlot: hasOccupancy(unit) ? unit.definition.occupancy.slot : null,
    };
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
): BoardSnapshot {
    const units: UnitSnapshot[] = [];
    const unitKeys = new Map<unknown, string>();

    for (const unit of allUnits(battle)) {
        if (unit.lifecycle !== "ACTIVE") {
            continue;
        }

        const anchor = projectUnitAnchor(unit);
        unitKeys.set(unit.ref, anchor.key);

        const hp = hasVitality(unit)
            ? {
                  current: unit.vitality.health.hp,
                  max: resolveMaxHp(unit.definition.vitality, unit.vitality),
              }
            : null;

        let skill: UnitSnapshot["skill"] = null;
        if (hasSkill(unit)) {
            const activationDef = unit.skill.definition.activation;
            const active = unit.skill.activation;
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

        units.push({
            id: unit.ref.id,
            label: resolveLabel(unit.definition.id),
            ...anchor,
            rank: hasRank(unit) ? unit.definition.rank.value : null,
            visualKind: resolveVisualKind(unit, anchor.role),
            profession:
                anchor.role === "OPERATOR" && hasProfession(unit)
                    ? unit.definition.profession.base
                    : null,
            present: isPresent(unit),
            radius: unitRadius(unit),
            hp,
            skill,
            ep,
            statuses: collectStatuses(battle, unit),
            draggable: false,
        });
    }

    const projectiles: ProjectileSnapshot[] = [];

    for (const projectile of allProjectiles(battle)) {
        if (projectile.lifecycle !== "ACTIVE") {
            continue;
        }

        // Content owns projectile state. Only references identical to live units are anchors.
        const { state } = projectile;
        const source = "source" in state ? state.source : "host" in state ? state.host : undefined;
        const sourceKey = unitKeys.get(source);
        const targetKey = "target" in state ? unitKeys.get(state.target) : undefined;
        projectiles.push({
            key: projectileKeyForId(projectile.id),
            position: projectile.position,
            side: projectile.side,
            kind: projectile.definition.id,
            ...(sourceKey && { sourceKey }),
            ...(targetKey && { targetKey }),
        });
    }

    return {
        tick: battle.tick,
        map: projectMap(battle.battlefield.map),
        units,
        projectiles,
    };
}
