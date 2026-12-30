import type { State } from "../../../../../../core/battle/index.js";
import { inCategories, inRange } from "../../../../../../core/battle/targeting/index.js";
import { chance } from "../../../../../../core/battle/rng.js";
import { create as modifier } from "../../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../../core/ref.js";
import * as effects from "../../../../../../core/effect/index.js";
import { fromTiles } from "../../../../../../core/geometry/range.js";
import { Hooks } from "../../../../../../core/hook.js";
import * as actions from "../../../../../../core/unit/capability/action/index.js";
import { profession, side } from "../../../../../../core/unit/capability/classification/index.js";
import { hasOccupancy } from "../../../../../../core/unit/capability/occupancy/index.js";
import * as skill from "../../../../../../core/unit/capability/skill/index.js";
import {
    allowsRestrictions,
    hasTargetable,
    type Targetable,
} from "../../../../../../core/unit/capability/targetable/capability.js";
import { living, type Vitality } from "../../../../../../core/unit/capability/vitality/index.js";
import {
    all,
    entered,
    ref,
    remove,
    removing,
    update,
    type Unit,
} from "../../../../../../core/unit/index.js";
import { contactAura } from "../../../../../common/aura.js";
import * as capabilities from "../../../../../common/capabilities.js";
import { summoner } from "../../../../common/summon-owner.js";
import { normalSite } from "../../../../common/summon-placement.js";
import { recharge } from "../../device-supply.js";
import type { Device } from "../parameters.js";

const allies = side("ALLY");
const ordinary = inCategories(["DEFAULT"]);
const operators = profession(
    ["VANGUARD", "GUARD", "DEFENDER", "SNIPER", "CASTER", "MEDIC", "SUPPORTER", "SPECIALIST"],
    false,
);

export function supportAura<S extends object, H extends object>(
    device: Device,
    child: effects.Definition<S, Unit & H>,
    accepts: (unit: Unit) => unit is Unit & H,
) {
    return contactAura(
        child.id + "/aura",
        child,
        (battle, source: Unit) =>
            hasOccupancy(source)
                ? all(battle).filter(
                      inRange(source.position, fromTiles(device.range, source.occupancy.direction)),
                  )
                : [],
        (battle, source, target): target is Unit & H =>
            allies(target) &&
            operators(target) &&
            ordinary(target) &&
            allowsRestrictions(battle, source)(target) &&
            living(target) &&
            accepts(target),
    );
}

function speedBonus(device: Device) {
    const bonus: effects.Definition<object, Unit & actions.ActionCapability> = {
        id: "stainless/device-speed",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                actions.setSpeedContribution({
                    id: `@effect/${self.id}/speed`,
                    group: null,
                    value: [modifier({ addition: device.attackSpeed })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                actions.removeSpeedContribution(`@effect/${self.id}/speed`),
            ),
    };

    return supportAura(device, bonus, actions.hasAction);
}

type Recycling = NonNullable<Device["recycling"]>;

function nearby(owner: Unit, device: Unit, recycling: Recycling) {
    return inRange(owner.position, fromTiles(recycling.range, "RIGHT"))(device);
}

function recoveryAura(owner: Ref<Unit>, recycling: Recycling) {
    const id = "stainless/economy";
    const bonus: effects.Definition<object, Unit & skill.SkillCapability> = {
        id,
        group: { type: "DEFAULT", id, priority: 0 },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                skill.setSpContribution("recoverySpeed", {
                    id,
                    group: null,
                    value: [modifier({ addition: recycling.recoverySpeed })],
                }),
            ),
        onDisable: (battle, self) =>
            update(battle, self.ref.host, skill.removeSpContribution("recoverySpeed", id)),
    };

    return contactAura(
        id + "/aura",
        bonus,
        (battle, source: Unit) => {
            const target = owner.get(battle);

            return target !== undefined && nearby(target, source, recycling) ? [target] : [];
        },
        (_battle, _source, target): target is Unit & skill.SkillCapability =>
            skill.hasSkill(target),
    );
}

export const permanent = {
    expiration: { type: "INFINITE" },
    enabled: true,
    durable: true,
    resistable: false,
} as const;

const lifetime: effects.Definition<object, Unit> = {
    id: "stainless/device-owner",
    group: null,
    initialize: () => ({}),
    onEnd: (battle, self) =>
        self.ref.host.get(battle)?.lifecycle === "ACTIVE"
            ? remove(battle, self.ref.host, { reason: "DEATH", killer: null })
            : battle,
};

export type DeviceHost = Unit & Vitality;

type Entry = (
    battle: State,
    host: Ref<DeviceHost & Targetable>,
    owner: Ref<Unit & skill.SkillCapability>,
) => State;

export function deviceBase(device: Device, entry: Entry) {
    const { id, attributes, recycling } = device;
    const speed = device.attackSpeed > 0 ? speedBonus(device) : null;
    let hooks = Hooks.empty().set(entered, {
        id: "stainless/device",
        priority: 0,
        invoke(battle, self) {
            const source = summoner(battle, self)?.get(battle);
            if (
                source === undefined ||
                !skill.hasSkill(source) ||
                !living(self) ||
                !hasTargetable(self)
            ) {
                return { state: remove(battle, ref(self), { reason: "SCRIPT" }), value: undefined };
            }

            const host = ref(self);
            const initial = { ...permanent, source: ref(source), scopes: [ref(source)] };
            battle = effects.install(battle, host, lifetime, initial).state;

            if (recycling !== null && recycling.recoverySpeed > 0) {
                battle = effects.install(
                    battle,
                    host,
                    recoveryAura(ref(source), recycling),
                    initial,
                ).state;
            }
            if (speed !== null) {
                battle = effects.install(battle, host, speed, initial).state;
            }

            return { state: entry(battle, host, ref(source)), value: undefined };
        },
    });
    if (recycling !== null) {
        hooks = hooks.set(removing, {
            id: "stainless/recycle",
            priority: 0,
            invoke(battle, { unit }) {
                const source = summoner(battle, unit)?.get(battle);
                if (source === undefined || !nearby(source, unit, recycling)) {
                    return { state: battle, value: undefined };
                }

                const roll = chance(battle, recycling.probability);

                return {
                    state: roll.value
                        ? recharge(roll.state, ref(source), id, recycling.count)
                        : roll.state,
                    value: undefined,
                };
            },
        });
    }

    return {
        id,
        ownership: {},
        profession: { base: "TOKEN", sub: null, extra: [] },
        tags: { groups: [], filters: [] },
        vitality: capabilities.vitality(attributes),
        layer: { type: "GROUND" },
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.25 } },
        occupancy: { slot: "OCCUPANT" },
        deployable: {
            placement: device.position,
            placementRestrictions: [normalSite],
            retreatRestrictions: [],
            refund: null,
        },
        hooks,
    } as const;
}
