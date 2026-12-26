import type { State } from "../../../../../../core/battle/index.js";
import * as blocking from "../../../../../../core/battle/blocking/index.js";
import { increase } from "../../../../../../core/battle/resource/hp/index.js";
import * as rng from "../../../../../../core/battle/rng.js";
import { get } from "../../../../../../core/battlefield/map/map.js";
import { at } from "../../../../../../core/battlefield/occupancy.js";
import type { Ref } from "../../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../../core/common/vector.js";
import * as effects from "../../../../../../core/effect/index.js";
import { encourageImmunity } from "../../../../../../core/effects/attribute.js";
import { healFree } from "../../../../../../core/effects/protection/index.js";
import { Tile, World } from "../../../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../../../core/hook.js";
import {
    blockable,
    blocker,
    sides,
    type Blocker,
    type Restriction,
} from "../../../../../../core/unit/capability/blocking/index.js";
import { side } from "../../../../../../core/unit/capability/classification/index.js";
import type { Restriction as TargetRestriction } from "../../../../../../core/unit/capability/targetable/capability.js";
import {
    hasVitality,
    increaseHp,
    lossCommitting,
    resolveMaxHp,
    type Vitality,
} from "../../../../../../core/unit/capability/vitality/index.js";
import {
    add,
    all,
    entered,
    initialize,
    ref,
    remove,
    removing,
    tick,
    update,
    type Unit,
} from "../../../../../../core/unit/index.js";
import * as capabilities from "../../../../../common/capabilities.js";
import { inheritOwnership } from "../../../../common/summon-owner.js";
import type { S3 } from "../parameters.js";

const ownerKey = Symbol("tragodia/cage-owner");

type Cage = Unit & Blocker & Vitality;

function owned(unit: Unit, owner: Ref<Unit>): unit is Cage {
    return (
        ownerKey in unit.definition &&
        unit.definition[ownerKey] === owner &&
        blocker.hasBlocker(unit) &&
        hasVitality(unit)
    );
}

const closed: Restriction = {
    allows: (_, { blocker, blockable }) => blockable.blockable.relation?.blocker === ref(blocker),
};
const listId = "tragodia/captives";
const captivesOnly: TargetRestriction = {
    allows: (battle, { source, target }) =>
        side("ENEMY")(source) && blockedBy(battle, target, ref(source)),
};

function blockedBy(battle: State, target: Unit, source: Ref<Unit> | null) {
    return (
        source !== null &&
        blocker.hasBlocker(target) &&
        blocking.blocked(battle, ref(target)).some((enemy) => enemy === source)
    );
}

const calculateOffset: blocker.Definition["calculateOffset"] = (battle, cage, target) => {
    const direction = Vec2.sub(target.position, cage.position);
    const length = Vec2.length(direction);
    let to = target.position;
    if (length > 0.2) {
        const draw = rng.next(battle);
        battle = draw.state;
        to = Vec2.add(cage.position, Vec2.scale(direction, (0.2 * draw.value) / length));
    }

    return { state: battle, value: { from: target.position, to, startTick: battle.tick } };
};

function capacity(battle: State, host: Ref<Unit & Blocker>, extra = 0) {
    return update(
        battle,
        host,
        blocker.setCapacityContribution({
            id: listId,
            group: null,
            value: [{ type: "ADD", value: blocking.usedCapacity(battle, host) + extra }],
        }),
    );
}

function capture(battle: State, host: Ref<Cage>) {
    if (host.get(battle)?.lifecycle !== "ACTIVE") {
        return battle;
    }

    battle = blocker.releaseAll(battle, host);
    const cage = host.get(battle);
    if (cage?.lifecycle !== "ACTIVE") {
        return battle;
    }

    battle = increaseHp(battle, host, resolveMaxHp(cage.definition.vitality, cage.vitality)).state;
    const candidates = all(battle)
        .filter(blockable.hasBlockable)
        .filter(side("ENEMY"))
        .filter((enemy) => Vec2.equal(World.toTile(enemy.position), cage.position))
        .map(ref)
        .toArray();
    // Ordinary search can retain captives, but only a spawn or refresh may acquire them.
    battle = update(battle, host, blocker.removeRestriction(listId));

    for (const target of candidates) {
        const enemy = target.get(battle);
        if (host.get(battle)?.lifecycle !== "ACTIVE") {
            return battle;
        }
        if (enemy?.lifecycle !== "ACTIVE" || enemy.blockable.relation !== null) {
            continue;
        }

        const volume = blockable.resolveVolume(enemy.definition.blockable, enemy.blockable);
        battle = capacity(battle, host, volume);
        battle = blocking.acquire(battle, host, target);
    }

    if (host.get(battle)?.lifecycle !== "ACTIVE") {
        return battle;
    }

    battle = update(
        battle,
        host,
        blocker.setRestriction({ id: listId, group: null, value: closed }),
    );

    return capacity(battle, host);
}

const hooks = Hooks.empty()
    .set(entered, {
        id: "tragodia/cage",
        priority: 0,
        invoke(battle, unit) {
            const host = ref(unit);

            for (const definition of [healFree, encourageImmunity]) {
                battle = effects.install(battle, host, definition, {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: true,
                }).state;
            }

            return { state: battle, value: undefined };
        },
    })
    .set(blocker.released, {
        id: "tragodia/capacity",
        priority: 0,
        invoke: (state, { host }) => ({
            state: host.get(state)?.lifecycle === "ACTIVE" ? capacity(state, host) : state,
            value: undefined,
        }),
    })
    .set(lossCommitting, {
        id: "tragodia/captive-loss",
        priority: 0,
        invoke(state, { request, previous }, next) {
            const target = request.target.get(state)!;
            const loss = next.hp < previous.hp && blockedBy(state, target, request.source);

            return { state, value: loss ? { ...previous, hp: previous.hp - 1 } : previous };
        },
    })
    .set(increase.receiving, {
        id: "tragodia/no-heal",
        priority: 0,
        invoke(state, { type }, pending) {
            return {
                state,
                value:
                    type === "HEALING" && pending.type === "NORMAL"
                        ? { ...pending, amount: 0 }
                        : pending,
            };
        },
    })
    .set(tick, {
        id: "tragodia/empty-cage",
        priority: 0,
        invoke(state, unit) {
            return {
                state:
                    blocker.hasBlocker(unit) && unit.blocker.relations.length === 0
                        ? remove(state, ref(unit), { reason: "EXPIRED" })
                        : state,
                value: undefined,
            };
        },
    });

function definition(owner: Ref<Unit>, { id, attributes, groupTags }: S3["token"]) {
    const zero = { default: 0, min: 0, max: 0 };

    return {
        id,
        hooks,
        [ownerKey]: owner,
        ownership: {},
        side: { value: "ALLY" },
        profession: { base: "TOKEN", sub: null, extra: [] },
        tags: { groups: groupTags, filters: [] },
        layer: { type: "GROUND" },
        occupancy: { slot: "OCCUPANT" },
        hitbox: { shape: { type: "CIRCLE", radius: 0.25, offset: [0, 0] } },
        targetable: {
            ...capabilities.targetable("DEFAULT", "CREATION_ORDER", attributes.taunt),
            restrictions: [{ id: "tragodia/captives-only", group: null, value: captivesOnly }],
        },
        vitality: {
            ...capabilities.vitality(attributes),
            recoverySpeed: zero,
            recoveryRatio: zero,
        },
        offense: capabilities.offense(attributes.attack),
        blocker: {
            capacity: attributes.blockCapacity,
            rule: { layers: ["GROUND", "AIR"], radius: Math.SQRT1_2, ignoreTerrain: true },
            calculateOffset,
            restrictions: [
                { id: "blocking/sides", group: null, value: sides("ENEMY") },
                { id: listId, group: null, value: closed },
            ],
        },
    } as const;
}

export function imprison(
    battle: State,
    owner: Ref<Unit>,
    target: Unit,
    skill: S3,
    refresh: boolean,
) {
    const tile = World.toTile(target.position);
    if (get(battle.battlefield.map, tile)?.state.elevation !== "LOWLAND") {
        return battle;
    }

    const current = at(battle.battlefield, tile)?.occupant?.get(battle);
    if (current) {
        return refresh && owned(current, owner) ? capture(battle, ref(current)) : battle;
    }

    const source = owner.get(battle);
    const created = initialize(battle, {
        definition: definition(owner, skill.token),
        position: Tile.center(tile),
        initial: { occupancy: { tile, direction: null } },
        hooks: Hooks.empty(),
    });
    battle = add(created.state, inheritOwnership(created.value, source));

    return capture(battle, ref(created.value));
}

const linger: effects.Definition<object, Unit> = {
    id: "tragodia/cage-lifetime",
    group: null,
    initialize: () => ({}),
    onEnd: (battle, self, reason) =>
        reason === "EXPIRED" ? remove(battle, self.ref.host, { reason: "EXPIRED" }) : battle,
};

function cages(battle: State, owner: Ref<Unit>) {
    return all(battle)
        .filter((unit) => unit.lifecycle === "ACTIVE" && owned(unit, owner))
        .map(ref)
        .toArray();
}

export function retain(battle: State, owner: Ref<Unit>) {
    for (const cage of cages(battle, owner)) {
        const timer = effects
            .forHost(battle, cage)
            .find((effect) => effect.definition === linger && effect.source === owner);
        if (timer) {
            battle = effects.remove(battle, ref(timer), "REACTIVATED");
        }
    }

    return battle;
}

export function expire(battle: State, owner: Ref<Unit>, ticks: number) {
    for (const cage of cages(battle, owner)) {
        battle = effects.install(battle, cage, linger, {
            source: owner,
            scopes: [],
            expiration: { type: "DEADLINE", tick: battle.tick + ticks },
            enabled: true,
            durable: true,
            resistable: false,
        }).state;
    }

    return battle;
}

export const cleanup = Hooks.empty().set(removing, {
    id: "tragodia/clear-cages",
    priority: 0,
    invoke(state, { unit }) {
        for (const cage of cages(state, ref(unit))) {
            state = remove(state, cage, { reason: "EXPIRED" });
        }

        return { state, value: undefined };
    },
});
