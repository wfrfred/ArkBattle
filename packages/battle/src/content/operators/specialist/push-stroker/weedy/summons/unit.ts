import * as effects from "../../../../../../core/effect/index.js";
import { allyBursts } from "../../../../../../core/effects/elemental/index.js";
import { healFree } from "../../../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../../../core/hook.js";
import type { ActionCapability } from "../../../../../../core/unit/capability/action/index.js";
import type {
    Ownership,
    ProfessionCapability,
    Tags,
} from "../../../../../../core/unit/capability/classification/index.js";
import type { Deployable } from "../../../../../../core/unit/capability/deployable/index.js";
import type { Elemental } from "../../../../../../core/unit/capability/elemental/index.js";
import type { Facing } from "../../../../../../core/unit/capability/facing/index.js";
import type { Hitbox } from "../../../../../../core/unit/capability/hitbox/capability.js";
import type { Layer } from "../../../../../../core/unit/capability/layer/index.js";
import type { Range } from "../../../../../../core/unit/capability/range/index.js";
import type { SkillCapability } from "../../../../../../core/unit/capability/skill/index.js";
import type { Targetable } from "../../../../../../core/unit/capability/targetable/capability.js";
import type { Vitality } from "../../../../../../core/unit/capability/vitality/index.js";
import { entered, remove, ref, type Unit } from "../../../../../../core/unit/index.js";
import * as capabilities from "../../../../../common/capabilities.js";
import { activeOwner, type Owner } from "../../../../common/summon-owner.js";
import { tokenId, type Cannon, type Skill } from "../parameters.js";
import type { Launcher } from "../projectile.js";
import { createS3 } from "../s3.js";
import { createNormal } from "./attack.js";
import { boost } from "./boost.js";

type Body = Launcher &
    Deployable &
    Ownership &
    ProfessionCapability<"TOKEN"> &
    Tags &
    Elemental &
    Facing &
    Hitbox &
    Layer &
    Range &
    Targetable &
    Vitality & { readonly definition: { readonly cannonOwner: Owner["reference"] } };

type WaterCannon = Body & ActionCapability<WaterCannon>;

type RemoteCannon = Body & ActionCapability<RemoteCannon> & SkillCapability<RemoteCannon>;

const lifetime: effects.Definition<object, Unit> = {
    id: "water-cannon/lifetime",
    group: null,
    initialize: () => ({}),
    onEnd: (battle, self) =>
        self.ref.host.get(battle)?.lifecycle === "ACTIVE"
            ? remove(battle, self.ref.host, { reason: "DEATH", killer: null })
            : battle,
};

function hooks(owner: Owner, token: Cannon) {
    const resolve = activeOwner(owner);
    const aura = token.boost === null ? null : boost(owner, token.boost);

    return Hooks.empty().set(entered, {
        id: lifetime.id,
        priority: 0,
        invoke(battle, unit) {
            const source = resolve(battle);
            const host = ref(unit);
            if (source === undefined) {
                return {
                    state: remove(battle, host, { reason: "DEATH", killer: null }),
                    value: undefined,
                };
            }

            const installed = effects.install(battle, host, lifetime, {
                source,
                scopes: [source],
                expiration: effects.duration(token.durationTicks),
                enabled: true,
                durable: true,
                resistable: false,
            });
            battle = installed.state;

            if (installed.value === null) {
                return {
                    state: remove(battle, host, { reason: "DEATH", killer: null }),
                    value: undefined,
                };
            }

            const initial = {
                source: host,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                durable: true,
                resistable: false,
            } as const;
            battle = effects.install(battle, host, healFree, initial).state;

            if (aura !== null && host.get(battle)?.lifecycle === "ACTIVE") {
                battle = effects.install(battle, host, aura, initial).state;
            }

            return { state: battle, value: undefined };
        },
    });
}

export function create(
    owner: Owner,
    token: Cannon,
    skill: Skill,
): WaterCannon["definition"] | RemoteCannon["definition"] {
    const { attributes } = token;
    const body: Body["definition"] = {
        id: tokenId,
        cannonOwner: owner.reference,
        hooks: hooks(owner, token),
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
        shifter: { baseForceLevel: { default: token.boost?.force ?? 0, min: null, max: null } },
        offense: capabilities.offense(attributes.attack),
        vitality: capabilities.vitality(attributes),
        elemental: capabilities.elemental({
            maxEp: 1000,
            elementResistance: 0,
            damageResistance: 0,
            bursts: allyBursts,
        }),
        deployable: {
            placement: "ALL",
            retreatRestrictions: [],
            refund: { rate: 0.5, limit: "BASE_COST" },
        },
    };
    const normal = createNormal();
    const base = {
        ...capabilities.actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
        engagementAttack: null,
    };
    if (skill.type !== "S3") {
        return {
            ...body,
            action: { ...base, definitions: [normal] },
        } satisfies WaterCannon["definition"];
    }

    const { definition, cast } = createS3({ trigger: "CONTENT", skill: skill.remote, owner });

    return {
        ...body,
        skill: { definition },
        action: {
            ...base,
            definitions: [normal, cast],
            select: (state, self) => ({
                state,
                value: self.skill.activation === null ? [normal.id] : [],
            }),
        },
    } satisfies RemoteCannon["definition"];
}
