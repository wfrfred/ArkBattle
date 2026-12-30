import { calculateOffset } from "../../../../../../core/battle/blocking/index.js";
import type { State as BattleState } from "../../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../../core/ref.js";
import { Vec2 } from "../../../../../../core/common/vector.js";
import * as effects from "../../../../../../core/effect/index.js";
import { allyBursts } from "../../../../../../core/effects/elemental/index.js";
import { healFree } from "../../../../../../core/effects/protection/index.js";
import { Direction, DIRECTIONS } from "../../../../../../core/geometry/direction.js";
import { Hooks } from "../../../../../../core/hook.js";
import {
    hasAction,
    type ActionCapability,
} from "../../../../../../core/unit/capability/action/index.js";
import { blocker, sides } from "../../../../../../core/unit/capability/blocking/index.js";
import { hasSide } from "../../../../../../core/unit/capability/classification/index.js";
import {
    hasDeployable,
    type Deployable,
    type PlacementRestriction,
} from "../../../../../../core/unit/capability/deployable/index.js";
import {
    hasFacing,
    turn,
    type Facing,
} from "../../../../../../core/unit/capability/facing/index.js";
import {
    hasDirection,
    hasOccupancy,
    setDirection,
    type Directional,
    type Occupancy,
} from "../../../../../../core/unit/capability/occupancy/index.js";
import {
    hasSkill,
    type SkillCapability,
    type ActivationRef,
} from "../../../../../../core/unit/capability/skill/index.js";
import {
    hasVitality,
    type Vitality,
} from "../../../../../../core/unit/capability/vitality/index.js";
import {
    entered,
    removing,
    setHook,
    update,
    type Unit,
} from "../../../../../../core/unit/index.js";
import {
    normalSite,
    matchingPlacement,
    lowland,
    noDirection,
} from "../../../../common/summon-placement.js";
import * as capabilities from "../../../../../common/capabilities.js";
import { forceRetreat } from "../../../../common/forced-retreat.js";
import { summoner } from "../../../../common/summon-owner.js";
import { tokenId, type Parameters } from "../parameters.js";
import { charge, cover } from "../talent.js";

export type ShieldBonus = (
    battle: BattleState,
    host: Ref<Unit & SkillCapability & ActionCapability>,
    activation: ActivationRef,
    timer: Ref<effects.Effect<LifetimeState, Unit & Deployable & Vitality>>,
) => BattleState;

interface LifetimeState {
    readonly boostedBy: ActivationRef | null;
}

const lifetime: effects.Definition<LifetimeState, Unit & Deployable & Vitality> = {
    id: "jessica-the-liberated/shield-lifetime",
    group: null,
    initialize: () => ({ boostedBy: null }),
    onEnd: (battle, self) => forceRetreat(battle, self.ref.host),
};

export function applyBonus(
    battle: BattleState,
    host: Ref<Unit & SkillCapability & ActionCapability>,
    activation: ActivationRef,
    shield: Ref<Unit>,
    bonus: ShieldBonus,
) {
    // Shield entry and skill startup can run inside each other's notifications.
    const timer = effects.forHost(battle, shield).find((effect) => effect.definition === lifetime);
    const current = timer && effects.get(battle, ref(timer), lifetime);
    if (current?.lifecycle !== "ACTIVE" || current.state.boostedBy === activation) {
        return battle;
    }

    battle = effects.setState(battle, ref(current), { boostedBy: activation });

    return bonus(battle, host, activation, ref(current));
}

function turnToShield(
    battle: BattleState,
    source: Unit & Directional & Facing,
    self: Unit & Occupancy,
) {
    const host = ref(source);
    const previous = source.occupancy.direction;
    const facing = source.facing.direction;
    const offset = Vec2.sub(self.occupancy.tile, source.occupancy.tile);
    const direction = DIRECTIONS.find((d) => Vec2.equal(offset, Direction.vector(d)))!;
    battle = update(battle, host, setDirection(direction));
    battle = turn(battle, host, direction === "LEFT" ? "LEFT" : "RIGHT", "FORCED");

    return update(
        battle,
        ref(self),
        setHook(removing, {
            id: "jessica-the-liberated/restore",
            priority: 0,
            invoke(battle) {
                if (host.get(battle)?.lifecycle === "ACTIVE") {
                    battle = update(battle, host, setDirection(previous));
                    battle = turn(battle, host, facing, "FORCED");
                }

                return { state: battle, value: undefined };
            },
        }),
    );
}

function hooks(parameters: Parameters["shield"], bonus: ShieldBonus | null) {
    const aura = cover(parameters);

    return Hooks.empty().set(entered, {
        id: "jessica-the-liberated/shield",
        priority: 0,
        invoke(battle, self) {
            if (
                !hasDeployable(self) ||
                !hasOccupancy(self) ||
                !hasVitality(self) ||
                self.deployable.card === null
            ) {
                return { state: battle, value: undefined };
            }

            const source = summoner(battle, self)?.get(battle);
            if (
                source === undefined ||
                !hasDirection(source) ||
                !hasFacing(source) ||
                !hasSide(source) ||
                !hasSkill(source) ||
                !hasAction(source)
            ) {
                return { state: forceRetreat(battle, ref(self)), value: undefined };
            }

            const host = ref(source);
            const shield = ref(self);
            battle = turnToShield(battle, source, self);

            if (parameters.charge !== null) {
                battle = charge(battle, host, shield, self.deployable.card, parameters.charge);
            }

            const initial = {
                source: host,
                scopes: [],
                enabled: true,
                durable: false,
                resistable: false,
                expiration: { type: "INFINITE" },
            } as const;
            battle = effects.install(battle, shield, lifetime, {
                ...initial,
                scopes: [host],
                expiration: effects.duration(parameters.durationTicks),
            }).state;

            battle = effects.install(battle, shield, healFree, initial).state;
            battle = effects.install(battle, host, aura, { ...initial, scopes: [shield] }).state;
            const active = host.get(battle)?.skill.activation;
            if (
                bonus !== null &&
                active?.lifecycle === "ACTIVE" &&
                shield.get(battle)?.lifecycle === "ACTIVE"
            ) {
                battle = applyBonus(battle, host, ref(active), shield, bonus);
            }

            return { state: battle, value: undefined };
        },
    });
}

const adjacentToOwner: PlacementRestriction = {
    allows(_field, { destination, owner }) {
        return (
            owner?.lifecycle === "ACTIVE" &&
            hasDirection(owner) &&
            Vec2.distanceSquared(owner.occupancy.tile, destination.tile) === 1
        );
    },
};

export function create(parameters: Parameters["shield"], bonus: ShieldBonus | null) {
    const { attributes, taunt, groupTags } = parameters;

    return {
        id: tokenId,
        side: { value: "ALLY" },
        ownership: {},
        profession: { base: "TOKEN", sub: null, extra: [] },
        tags: { groups: groupTags, filters: [] },
        targetable: capabilities.targetable("DEFAULT", "CREATION_ORDER", attributes.taunt + taunt),
        layer: { type: "GROUND" },
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.25 } },
        occupancy: { slot: "OCCUPANT" },
        deployable: {
            placement: "MELEE",
            placementRestrictions: [
                normalSite,
                matchingPlacement("MELEE"),
                lowland,
                noDirection,
                {
                    id: "jessica-the-liberated/adjacent-to-owner",
                    group: null,
                    value: adjacentToOwner,
                },
            ],
            retreatRestrictions: [],
            refund: { rate: 0.5, limit: "BASE_COST" },
        },
        blocker: {
            calculateOffset,
            capacity: attributes.blockCapacity,
            rule: blocker.ground,
            restrictions: [{ id: "blocking/sides", group: null, value: sides("ENEMY") }],
        },
        vitality: capabilities.vitality(attributes),
        elemental: capabilities.elemental({
            maxEp: 1000,
            elementResistance: 0,
            damageResistance: 0,
            bursts: allyBursts,
        }),
        hooks: hooks(parameters, bonus),
    } as const;
}
