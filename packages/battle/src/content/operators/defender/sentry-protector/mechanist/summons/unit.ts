import { calculateOffset } from "../../../../../../core/battle/blocking/index.js";
import * as card from "../../../../../../core/battle/deployment/deck/card/index.js";
import type { State as BattleState } from "../../../../../../core/battle/index.js";
import { get as getTile } from "../../../../../../core/battlefield/map/map.js";
import type { Ref } from "../../../../../../core/common/ref.js";
import * as effects from "../../../../../../core/effect/index.js";
import { allyBursts } from "../../../../../../core/effects/elemental/index.js";
import { healFree } from "../../../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../../../core/hook.js";
import { available } from "../../../../../../core/lifetime/index.js";
import { secondsToTicks } from "../../../../../../core/tick.js";
import { blocker, sides } from "../../../../../../core/unit/capability/blocking/index.js";
import { hasSide } from "../../../../../../core/unit/capability/classification/index.js";
import {
    hasDeployable,
    type Deployable,
} from "../../../../../../core/unit/capability/deployable/index.js";
import { hasOffense } from "../../../../../../core/unit/capability/offense/index.js";
import {
    hasSkill,
    type SkillCapability,
} from "../../../../../../core/unit/capability/skill/index.js";
import {
    hasVitality,
    type Vitality,
} from "../../../../../../core/unit/capability/vitality/index.js";
import { entered, ref, type Unit } from "../../../../../../core/unit/index.js";
import * as capabilities from "../../../../../common/capabilities.js";
import { normal } from "../../../../../terrain/condition.js";
import { forceRetreat } from "../../../../common/forced-retreat.js";
import { createMeleeAttack } from "../../../../common/attack.js";
import {
    activeOwner,
    ownerDeployment,
    ownerOf,
    requireActiveOwner,
    type Owner,
} from "../../../../common/summon-owner.js";
import type { Shooter } from "../projectile.js";
import { grantBarrier } from "../barrier.js";
import { tokenId, type Parameters } from "../parameters.js";

type Token = NonNullable<Parameters["token"]>;

export type Source = Shooter & SkillCapability;

type Entry = (battle: BattleState, source: Ref<Source>, token: Ref<Unit & Vitality>) => BattleState;

function tokenCard(battle: BattleState, owner: Owner) {
    const deployment = ownerDeployment(battle, owner);
    if (deployment === null) {
        return undefined;
    }

    return card
        .all(battle, deployment)
        .find(
            ({ unitDefinition }) =>
                unitDefinition.id === tokenId &&
                "mechanistOwner" in unitDefinition &&
                unitDefinition.mechanistOwner === owner.reference,
        );
}

export function currentToken(battle: BattleState, host: Ref<Unit>) {
    const token = tokenCard(battle, ownerOf(battle, host))?.units[0]?.get(battle);

    return token?.lifecycle === "ACTIVE" && hasVitality(token) ? token : undefined;
}

const withdrawal: effects.Definition<object, Unit & Deployable> = {
    id: "mechanist/withdrawal",
    group: null,
    initialize: () => ({}),
    onEnd: (battle, self) => forceRetreat(battle, self.ref.host),
};

function createToken(owner: Owner, token: Token, onManual?: Entry) {
    const resolveOwner = activeOwner(owner);
    const { attributes } = token;
    const attack = createMeleeAttack({
        id: "normal-attack",
        damageType: "PHYSICAL",
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 45,
            minScale: 0.1,
            maxScale: 1,
            triggers: [{ type: "RELEASE", offsetTicks: 21 }],
        },
    });
    const hooks = Hooks.empty().set(entered, {
        id: "mechanist/structural-principle",
        priority: 0,
        invoke(battle, self) {
            if (!hasDeployable(self) || !hasVitality(self)) {
                return { state: battle, value: undefined };
            }

            const host = ref(self);
            const source = resolveOwner(battle);
            const landing = "mechanistLandingOwner" in self.definition;
            if (!source || (landing && self.definition.mechanistLandingOwner !== source)) {
                return { state: forceRetreat(battle, host), value: undefined };
            }

            const initial = {
                source: host,
                scopes: [],
                resistable: false,
                durable: false,
                enabled: true,
            };
            const lifetime = effects.install(battle, host, withdrawal, {
                ...initial,
                scopes: [source],
                durable: true,
                expiration: effects.duration(token.durationTicks),
            });
            battle = lifetime.state;

            if (!lifetime.value || !available(battle, lifetime.value)) {
                return { state: forceRetreat(battle, host), value: undefined };
            }

            battle = effects.install(battle, host, healFree, {
                ...initial,
                expiration: { type: "INFINITE" },
            }).state;

            if (token.shield !== null) {
                battle = grantBarrier(battle, host, host, token.shield, () => source);
            }

            const unit = source.get(battle);
            if (
                onManual &&
                self.deployable.card !== null &&
                !landing &&
                unit?.lifecycle === "ACTIVE" &&
                hasSkill(unit) &&
                hasSide(unit) &&
                hasOffense(unit) &&
                unit.skill.activation?.lifecycle === "ACTIVE" &&
                host.get(battle)?.lifecycle === "ACTIVE"
            ) {
                battle = onManual(battle, ref(unit), host);
            }

            return { state: battle, value: undefined };
        },
    });

    return {
        id: tokenId,
        mechanistOwner: owner.reference,
        hooks,
        side: { value: "ALLY" },
        ownership: {},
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
        elemental: capabilities.elemental({
            maxEp: 1000,
            elementResistance: 0,
            damageResistance: 0,
            bursts: allyBursts,
        }),
        offense: capabilities.offense(attributes.attack),
        deployable: { placement: token.position, retreatRestrictions: [], refund: null },
        action: {
            ...capabilities.actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            engagementAttack: null,
            definitions: [attack],
        },
    } as const;
}

function supply(owner: Owner, token: Token): card.Definition<object, "UNIQUE"> {
    return {
        policy: "UNIQUE",
        slot: 0,
        dp: { parameters: card.dp.create({ cost: token.attributes.cost }), increase: false },
        supply: {
            stock: 1,
            consumption: 1,
            stockLimit: 1,
            activeLimit: 1,
            cooldown: secondsToTicks(token.attributes.redeployTime),
        },
        selectionRestrictions: [requireActiveOwner(owner)],
        deployment: card.standardDeployment,
        acceptsUnitPlacement(battle, request) {
            const tile = getTile(battle.battlefield.map, request.tilePosition)?.state;

            return (
                request.direction !== null &&
                tile?.elevation === "LOWLAND" &&
                (tile.placement === token.position || tile.placement === "ALL") &&
                (tile.siteCondition === null || tile.siteCondition === normal)
            );
        },
        initialize: (battle) => ({ state: battle, value: {} }),
        hooks: Hooks.empty(),
    };
}

export function talents({ token, shield }: Parameters, onManual?: Entry) {
    if (token === null) {
        return Hooks.empty();
    }

    return Hooks.empty().set(entered, {
        id: "mechanist/talents",
        priority: 0,
        invoke(battle, self) {
            const owner = ownerOf(battle, ref(self));
            const deployment = ownerDeployment(battle, owner);
            if (deployment !== null && !tokenCard(battle, owner)) {
                const created = card.initialize(battle, deployment, {
                    definition: supply(owner, token),
                    unitDefinition: createToken(owner, token, onManual),
                });
                battle = card.add(created.state, created.value);
            }
            if (shield !== null && hasVitality(self)) {
                battle = grantBarrier(battle, ref(self), ref(self), shield, (current) => {
                    const token = currentToken(current, ref(self));

                    return token && ref(token);
                });
            }

            return { state: battle, value: undefined };
        },
    });
}
