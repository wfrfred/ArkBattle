import type { State as BattleState } from "../../../../../../core/battle/index.js";
import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { get } from "../../../../../../core/battlefield/map/map.js";
import { HIGH_COST_THRESHOLD } from "../../../../../../core/battlefield/navigation/map.js";
import * as navigation from "../../../../../../core/battlefield/navigation/query.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../../core/common/vector.js";
import * as effects from "../../../../../../core/effect/index.js";
import * as abnormal from "../../../../../../core/effects/abnormal/index.js";
import { World, type WorldPosition } from "../../../../../../core/geometry/coordinate.js";
import { Direction } from "../../../../../../core/geometry/direction.js";
import * as projectiles from "../../../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../../../core/tick.js";
import type { Sided } from "../../../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../../../core/unit/capability/occupancy/index.js";
import { isPresent } from "../../../../../../core/unit/capability/presence/index.js";
import { shiftable } from "../../../../../../core/unit/capability/shifting/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import { all, setPosition, update, type Unit } from "../../../../../../core/unit/index.js";
import {
    clementiaBlinkImmunity,
    shuBlinkImmunity,
    yuBlinkImmunity,
} from "../../../../../common/effects/blink.js";
import { hole } from "../../../../../terrain/definition.js";
import type { Parameters } from "../parameters.js";
import { createVortex } from "./vortex.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

export interface Storm {
    readonly projectile: Ref<projectiles.Projectile> | null;
}

interface Pod {
    readonly source: Ref<Unit & Sided>;
    readonly active: Ref<skills.Activation<Storm>>;
    readonly origin: WorldPosition;
    readonly direction: Direction;
    readonly launched: number;
    readonly passengers: readonly Ref<effects.Effect<object, Unit>>[];
    readonly mass: number;
}

const immunities = [
    shuBlinkImmunity,
    yuBlinkImmunity,
    clementiaBlinkImmunity,
    abnormal.isolateImmunity,
];
const flightTicks = secondsToTicks(1.5);
const speed = perSecondToPerTick(2);

// Case 109 identifies this giant by prefab. BOSS rank also includes ordinary walkers.
const giantBoss = "enemy_9021_acduml";

function canBoard(battle: BattleState, unit: Unit) {
    const target = ref(unit);

    return (
        unit.definition.id !== giantBoss &&
        !abnormal.isSelfBound(battle, target) &&
        !abnormal.isTeleportImmune(battle, target) &&
        !immunities.some((definition) => abnormal.hasImmunity(battle, target, definition))
    );
}

function board(battle: BattleState, self: projectiles.Projectile<Pod>, skill: Skill) {
    const pod = ref(self);
    const inside = targeting.inRange(self.position, [
        { type: "BOX", offset: [0, 0], halfExtents: [0.55, 0.55] },
    ]);
    const candidates = all(battle).filter(shiftable.hasShiftable).filter(inside).map(ref);

    for (const target of candidates) {
        const current = pod.get(battle);
        if (current?.lifecycle !== "ACTIVE" || current.state.passengers.length >= skill.capacity) {
            break;
        }

        const { source, passengers, mass } = current.state;
        const owner = source.get(battle);
        const unit = target.get(battle);
        if (owner?.lifecycle !== "ACTIVE") {
            break;
        }
        if (
            unit?.locomotion.mode !== "WALK" ||
            passengers.some((passenger) => passenger.host === target) ||
            !targeting.damage(owner)(battle)(unit) ||
            !targeting.inLayers(["GROUND"])(unit) ||
            !targeting.inCategories(["DEFAULT"])(unit) ||
            !inside(unit) ||
            !canBoard(battle, unit)
        ) {
            continue;
        }

        const total = mass + shiftable.resolveMassLevel(battle, unit);
        if (total > skill.mass) {
            continue;
        }

        const installed = effects.install(battle, target, abnormal.isolate, {
            source,
            scopes: [pod],
            expiration: { type: "INFINITE" },
            enabled: true,
            resistable: false,
            durable: false,
        });
        battle = installed.state;

        const latest = pod.get(battle);
        if (latest?.lifecycle !== "ACTIVE") {
            break;
        }
        if (installed.value === null) {
            continue;
        }
        if (installed.value.get(battle)?.lifecycle !== "ACTIVE") {
            battle = effects.remove(battle, installed.value);
            continue;
        }

        battle = projectiles.update(battle, pod, {
            state: {
                ...latest.state,
                mass: total,
                passengers: [...latest.state.passengers, installed.value],
            },
        });
    }

    return battle;
}

function reachable(battle: BattleState, position: WorldPosition, destination: WorldPosition) {
    const state = battle.battlefield.navigation;
    const from = World.toTile(position);
    const distance = navigation.distance(state, "WALK", from, World.toTile(destination));

    return (
        distance !== null &&
        distance - navigation.effectiveMap(state, "WALK").get(from)!.cost < HIGH_COST_THRESHOLD
    );
}

function follow(battle: BattleState, self: projectiles.Projectile<Pod>) {
    const forward = Direction.vector(self.state.direction);

    for (const passenger of self.state.passengers) {
        if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
            break;
        }

        const unit = passenger.host.get(battle);
        if (!unit || passenger.get(battle)?.lifecycle !== "ACTIVE") {
            continue;
        }
        if (!isPresent(unit) || !reachable(battle, unit.position, self.position)) {
            battle = effects.remove(battle, passenger);
        } else if (Vec2.dot(Vec2.sub(self.position, unit.position), forward) > 0) {
            battle = update(battle, passenger.host, setPosition(self.position));
        }
    }

    return battle;
}

function blocked(battle: BattleState, position: WorldPosition, direction: Direction) {
    const tile = World.toTile(position);
    const forward = Direction.vector(direction);
    const edge = 0.5 - Vec2.dot(Vec2.sub(position, tile), forward);
    if (edge > 0.4 + 0.02) {
        return false;
    }

    const next = Vec2.add(tile, forward);
    const map = navigation.effectiveMap(battle.battlefield.navigation, "WALK");
    const destination = get(battle.battlefield.map, next);

    return (
        !map.get(tile)?.departures[direction] ||
        !map.get(next)?.passable ||
        destination?.state.elevation === "HIGHLAND" ||
        destination?.definition.terrain.definition === hole
    );
}

function podDefinition(skill: Skill, horizontal: boolean): projectiles.Definition<Pod> {
    return {
        id: horizontal ? "projectile_chr_clemnt_s2_lr" : "projectile_chr_clemnt_s2_ud",
        onEnter(battle, self) {
            const { source } = self.state;
            battle = effects.install(battle, source, abnormal.forceDisarm, {
                source,
                scopes: [ref(self)],
                expiration: effects.duration(secondsToTicks(10)),
                enabled: true,
                resistable: false,
                durable: false,
            }).state;

            return board(battle, self, skill);
        },
        onTick(battle, self) {
            const pod = ref(self);
            const { origin, launched, direction } = self.state;
            const elapsed = battle.tick - launched;
            const position = Vec2.add(
                origin,
                Vec2.scale(Direction.vector(direction), speed * elapsed),
            );
            battle = projectiles.update(battle, pod, { position });
            battle = board(battle, pod.get(battle)!, skill);
            const current = pod.get(battle);
            if (current?.lifecycle !== "ACTIVE") {
                return battle;
            }

            battle = follow(battle, current);

            if (elapsed >= flightTicks || blocked(battle, position, direction)) {
                return projectiles.remove(battle, pod, "ARRIVED");
            }

            return battle;
        },
        onEnd(battle, self, reason) {
            const { source, active } = self.state;
            const owner = source.get(battle);
            if (
                reason !== "ARRIVED" ||
                active.get(battle)?.lifecycle !== "ACTIVE" ||
                owner?.lifecycle !== "ACTIVE"
            ) {
                return battle;
            }

            return createVortex(battle, owner, active, self.position, skill);
        },
    };
}

export function launch(
    battle: BattleState,
    host: Ref<Unit & Occupancy & Sided>,
    active: Ref<skills.Activation<Storm>>,
    skill: Skill,
) {
    const source = host.get(battle)!;
    const { direction, tile } = source.occupancy;
    if (direction === null) {
        return battle;
    }

    const pod = projectiles.initialize(battle, {
        definition: podDefinition(skill, direction === "RIGHT" || direction === "LEFT"),
        position: tile,
        side: source.side.value,
        state: {
            source: host,
            active,
            origin: tile,
            direction,
            launched: battle.tick,
            mass: 0,
            passengers: [],
        },
    });
    battle = skills.setActivationState(pod.state, active, { projectile: ref(pod.value) });

    return projectiles.add(battle, pod.value);
}
