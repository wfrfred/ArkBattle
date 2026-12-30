import * as effects from "../../../../../../core/effect/index.js";
import { allyBursts } from "../../../../../../core/effects/elemental/index.js";
import type {
    Ownership,
    ProfessionCapability,
    Tags,
} from "../../../../../../core/unit/capability/classification/index.js";
import type { Elemental } from "../../../../../../core/unit/capability/elemental/index.js";
import type { Facing } from "../../../../../../core/unit/capability/facing/index.js";
import type { Hitbox } from "../../../../../../core/unit/capability/hitbox/capability.js";
import type { Layer } from "../../../../../../core/unit/capability/layer/index.js";
import type { Targetable } from "../../../../../../core/unit/capability/targetable/capability.js";
import type { Vitality } from "../../../../../../core/unit/capability/vitality/index.js";
import type { Deployable } from "../../../../../../core/unit/capability/deployable/index.js";
import { entered, remove, ref, type Unit } from "../../../../../../core/unit/index.js";
import * as capabilities from "../../../../../common/capabilities.js";
import {
    normalSite,
    matchingPlacement,
    requireDirection,
} from "../../../../common/summon-placement.js";
import { summoner } from "../../../../common/summon-owner.js";
import { launcher } from "../../attack.js";
import { createAttack, typewriterTiming, type Gunner } from "../attack.js";
import { tokenId, type Parameters } from "../parameters.js";
import type { TypewriterProgram } from "../unit.js";
import { weakness } from "./weakness.js";

type Typewriter = Gunner &
    Deployable &
    Ownership &
    ProfessionCapability<"TOKEN"> &
    Tags &
    Elemental &
    Facing &
    Hitbox &
    Layer &
    Targetable &
    Vitality;

const lifetime: effects.Definition<object, Unit> = {
    id: "typewriter/lifetime",
    group: null,
    initialize: () => ({}),
    onEnd: (battle, self) =>
        self.ref.host.get(battle)?.lifecycle === "ACTIVE"
            ? remove(battle, self.ref.host, { reason: "DEATH", killer: null })
            : battle,
};

export function create(
    token: Parameters["typewriter"],
    program: TypewriterProgram,
): Typewriter["definition"] {
    const { attributes } = token;
    const normal = createAttack(
        "normal-attack",
        typewriterTiming,
        launcher("projectile_chr_bgsnow_subbow", null),
    );
    const hooks = weakness(token.weakness).set(entered, {
        id: lifetime.id,
        priority: 0,
        invoke(battle, unit) {
            const source = summoner(battle, unit);
            const host = ref(unit);
            if (source !== undefined) {
                const installed = effects.install(battle, host, lifetime, {
                    source,
                    scopes: [source],
                    enabled: true,
                    resistable: false,
                    durable: true,
                    expiration: effects.duration(token.durationTicks),
                });
                battle = installed.state;

                if (installed.value !== null) {
                    return { state: battle, value: undefined };
                }
            }

            return {
                state: remove(battle, host, { reason: "DEATH", killer: null }),
                value: undefined,
            };
        },
    });

    return {
        id: tokenId,
        hooks,
        ownership: {},
        side: { value: "ALLY" },
        profession: { base: "TOKEN", sub: null, extra: [] },
        tags: { groups: token.groupTags, filters: [] },
        layer: { type: "GROUND" },
        targetable: capabilities.targetable("DEVICE", "CREATION_ORDER", attributes.taunt),
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.25 } },
        facing: { restrictions: [] },
        occupancy: { slot: "OCCUPANT" },
        range: { tiles: token.range },
        offense: capabilities.offense(attributes.attack),
        vitality: capabilities.vitality(attributes),
        elemental: capabilities.elemental({
            maxEp: 1000,
            elementResistance: 0,
            damageResistance: 0,
            bursts: allyBursts,
        }),
        deployable: {
            placement: "RANGED",
            placementRestrictions: [normalSite, matchingPlacement("RANGED"), requireDirection],
            retreatRestrictions: [],
            refund: null,
        },
        action: {
            ...capabilities.actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            engagementAttack: null,
            definitions: [normal, ...program.definitions],
            select(battle, self) {
                const { activation } = self.skill;
                if (activation === null) {
                    return { state: battle, value: [normal.id] };
                }

                return {
                    state: battle,
                    value: activation.lifecycle === "ACTIVE" ? program.active : [],
                };
            },
        },
        skill: { definition: program.skill },
    };
}
