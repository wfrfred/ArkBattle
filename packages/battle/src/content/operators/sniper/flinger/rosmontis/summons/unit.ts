import { blockerOf, calculateOffset } from "../../../../../../core/battle/blocking/index.js";
import * as damage from "../../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { at } from "../../../../../../core/battlefield/occupancy.js";
import type { Contribution } from "../../../../../../core/common/contribution.js";
import type { PlacementRestriction } from "../../../../../../core/unit/capability/deployable/index.js";
import { create as modifier } from "../../../../../../core/common/modifier.js";
import { ref } from "../../../../../../core/ref.js";
import * as effects from "../../../../../../core/effect/index.js";
import { stun } from "../../../../../../core/effects/abnormal/index.js";
import { healFree } from "../../../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../../../core/hook.js";
import { blocker, sides } from "../../../../../../core/unit/capability/blocking/index.js";
import {
    resolveAttack,
    sampleHit,
    type Offense,
} from "../../../../../../core/unit/capability/offense/index.js";
import { resolveRange, type Range } from "../../../../../../core/unit/capability/range/index.js";
import type * as skills from "../../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../../core/unit/capability/vitality/index.js";
import {
    all,
    compose,
    entered,
    remove,
    update,
    type Unit,
    type EnteredHook,
} from "../../../../../../core/unit/index.js";
import { allyBursts } from "../../../../../../core/effects/elemental/index.js";
import type { Sided } from "../../../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../../../core/unit/capability/occupancy/index.js";
import * as capabilities from "../../../../../common/capabilities.js";
import { normalSite, matchingPlacement, lowland } from "../../../../common/summon-placement.js";
import { tokenId, type Equipment } from "../parameters.js";

const emptySupport: Contribution<PlacementRestriction> = {
    id: "rosmontis/empty-support",
    group: null,
    value: { allows: (field, { destination }) => at(field, destination.tile)?.support == null },
};

const deployment: effects.Definition<object, Unit> = {
    id: "rosmontis/s3-equipment",
    group: null,
    initialize: () => ({}),
    onEnd: (battle, self) =>
        self.ref.host.get(battle)?.lifecycle === "ACTIVE"
            ? remove(battle, self.ref.host, { reason: "EXPIRED" })
            : battle,
};

export function bindEquipment(activation: skills.ActivationRef): EnteredHook {
    return {
        id: deployment.id,
        priority: -2,
        invoke(battle, self) {
            const host = ref(self);
            const source = activation.host;
            if (
                source.get(battle)?.lifecycle !== "ACTIVE" ||
                activation.get(battle)?.lifecycle !== "ACTIVE"
            ) {
                return { state: remove(battle, host, { reason: "EXPIRED" }), value: undefined };
            }

            const mark = effects.install(battle, host, deployment, {
                source,
                scopes: [source, activation],
                enabled: true,
                durable: true,
                resistable: false,
                expiration: { type: "INFINITE" },
            });

            return {
                state: mark.value ? mark.state : remove(mark.state, host, { reason: "EXPIRED" }),
                value: undefined,
            };
        },
    };
}

type Shield = Unit & Sided & Occupancy & Offense & Range;

function appearance(token: Equipment): skills.Definition<object, object, Shield> {
    return {
        id: token.skillId,
        sp: null,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "PASSIVE",
            startup: null,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks: 4 } }),
            onEnd(battle, host, _self, _skill, end) {
                const source = host.get(battle);
                if (source?.lifecycle !== "ACTIVE" || end.type !== "FINISHED") {
                    return battle;
                }

                const targets = all(battle)
                    .filter(targeting.damage(source)(battle))
                    .filter(targeting.inCategories(["DEFAULT"]))
                    .filter(targeting.inLayers(["GROUND"]))
                    .filter(targeting.inRange(source.position, resolveRange(source)))
                    .map(ref)
                    .toArray();
                const hit = sampleHit(battle, source, "PHYSICAL");
                battle = hit.state;

                for (const target of targets) {
                    if (host.get(battle)?.lifecycle !== "ACTIVE") {
                        break;
                    }
                    if (!vitality.canReceiveHp(battle, target)) {
                        continue;
                    }

                    battle = effects.install(battle, target, stun, {
                        source: host,
                        scopes: [],
                        resistable: true,
                        durable: false,
                        enabled: true,
                        expiration: effects.duration(token.stunTicks),
                    }).state;
                    const owner = host.get(battle);
                    if (owner?.lifecycle !== "ACTIVE") {
                        break;
                    }

                    battle = damage.deal(
                        battle,
                        damage.createRequest({
                            source: host,
                            target,
                            attackHit: hit.value,
                            applyWay: "MELEE",
                            parameters: {
                                type: "PHYSICAL",
                                attack: { power: resolveAttack(battle, owner), multiplier: 0 },
                            },
                        }),
                    ).state;
                }

                return battle;
            },
        },
    };
}

export function create(token: Equipment) {
    const hooks = Hooks.empty()
        .set(entered, {
            id: "rosmontis/equipment",
            priority: -1,
            invoke(battle, self) {
                if (!vitality.hasVitality(self)) {
                    return { state: battle, value: undefined };
                }

                const host = ref(self);
                const initial = {
                    enabled: true,
                    durable: true,
                    resistable: false,
                    expiration: { type: "INFINITE" },
                } as const;
                const zero = {
                    id: "rosmontis/equipment",
                    group: null,
                    value: [modifier({ finalScaler: 0 })],
                };
                battle = update(
                    battle,
                    host,
                    compose(
                        vitality.setContribution("recoverySpeed", zero),
                        vitality.setContribution("recoveryRatio", zero),
                    ),
                );

                return {
                    state: effects.install(battle, host, healFree, {
                        ...initial,
                        source: host,
                        scopes: [],
                    }).state,
                    value: undefined,
                };
            },
        })
        .set(blocker.acquired, {
            id: "rosmontis/blocked-defense",
            priority: 0,
            invoke(battle, { relation }) {
                const target = relation.blocked.get(battle);
                if (
                    target &&
                    vitality.hasVitality(target) &&
                    target.blockable.relation === relation
                ) {
                    battle = update(
                        battle,
                        ref(target),
                        vitality.setContribution("defense", {
                            id: `rosmontis/equipment/${relation.blocker.id}`,
                            group: null,
                            value: [modifier({ addition: token.defense })],
                        }),
                    );
                }

                return { state: battle, value: undefined };
            },
        })
        .set(blocker.released, {
            id: "rosmontis/blocked-defense",
            priority: 0,
            invoke(battle, { relation }) {
                const target = relation.blocked.get(battle);
                if (
                    target &&
                    vitality.hasVitality(target) &&
                    blockerOf(battle, relation.blocked) !== relation.blocker
                ) {
                    battle = update(
                        battle,
                        ref(target),
                        vitality.removeContribution(
                            "defense",
                            `rosmontis/equipment/${relation.blocker.id}`,
                        ),
                    );
                }

                return { state: battle, value: undefined };
            },
        });
    const { attributes } = token;

    return {
        id: tokenId,
        ownership: {},
        side: { value: "ALLY" },
        profession: { base: "TOKEN", sub: null, extra: [] },
        tags: { groups: token.groupTags, filters: [] },
        layer: { type: "GROUND" },
        targetable: capabilities.targetable("DEFAULT", "CREATION_ORDER", attributes.taunt),
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.25 } },
        facing: { restrictions: [] },
        occupancy: { slot: "OCCUPANT" },
        range: { tiles: token.range },
        blocker: {
            calculateOffset,
            capacity: attributes.blockCapacity,
            rule: blocker.ground,
            restrictions: [{ id: "blocking/sides", group: null, value: sides("ENEMY") }],
        },
        vitality: capabilities.vitality(attributes),
        offense: capabilities.offense(attributes.attack),
        elemental: capabilities.elemental({
            maxEp: 1000,
            elementResistance: 0,
            damageResistance: 0,
            bursts: allyBursts,
        }),
        deployable: {
            placement: token.position,
            placementRestrictions: [
                normalSite,
                matchingPlacement(token.position),
                lowland,
                emptySupport,
            ],
            retreatRestrictions: [],
            refund: null,
        },
        hooks,
        skill: { definition: appearance(token) },
    } as const;
}
