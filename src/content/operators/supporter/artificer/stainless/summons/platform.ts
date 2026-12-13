import type { State } from "../../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../../core/common/ref.js";
import * as effects from "../../../../../../core/effect/index.js";
import { healFree, invincible } from "../../../../../../core/effects/protection/index.js";
import { TICKS_PER_SECOND } from "../../../../../../core/tick.js";
import * as offense from "../../../../../../core/unit/capability/offense/index.js";
import * as skill from "../../../../../../core/unit/capability/skill/index.js";
import { living } from "../../../../../../core/unit/capability/vitality/index.js";
import { ref, update, type Unit } from "../../../../../../core/unit/index.js";
import { targetable } from "../../../../../common/capabilities.js";
import type { Owner } from "../../../../common/summon-owner.js";
import { deployedDevices } from "../../device-supply.js";
import type { Device, Firepower, Supply, SupplyMode } from "../parameters.js";
import { loseHealth } from "./loss.js";
import { deviceBase, permanent, supportAura, type DeviceHost } from "./support.js";

function mode(enhanced: boolean): effects.Definition<object, DeviceHost> {
    const id = "stainless/platform-mode";

    return {
        id,
        group: { id, type: "DEFAULT", priority: enhanced ? 1 : 0 },
        initialize: () => ({}),
    };
}

export function firepowerMode(device: Firepower, enhanced: boolean) {
    const attack: effects.Definition<object, Unit & offense.Offense> = {
        id: "stainless/firepower",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                offense.setAttackContribution({
                    id: `@effect/${self.id}/attack`,
                    group: null,
                    value: [
                        modifier({ multiplier: device.attack * (enhanced ? device.scale : 1) }),
                    ],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                offense.removeAttackContribution(`@effect/${self.id}/attack`),
            ),
    };

    return effects.composeEffect(mode(enhanced), [supportAura(device, attack, offense.hasOffense)]);
}

interface Timer {
    readonly next: number;
}

function degeneration({ hpRatio }: SupplyMode): effects.Definition<Timer, DeviceHost> {
    const reset = (battle: State) => ({ next: battle.tick + TICKS_PER_SECOND });

    return {
        id: "stainless/supply-loss",
        group: null,
        initialize: reset,
        onEnable: (battle, self) => effects.setState(battle, ref(self), reset(battle)),
        onTick(battle, self) {
            if (battle.tick < self.state.next) {
                return battle;
            }

            return loseHealth(
                effects.setState(battle, ref(self), reset(battle)),
                self.ref.host,
                hpRatio,
            );
        },
    };
}

export function supplyMode(device: Supply, enhanced: boolean) {
    const parameters = enhanced ? device.enhanced : device.normal;
    const charge: effects.Definition<Timer, Unit & skill.SkillCapability> = {
        id: "stainless/supply",
        group: null,
        initialize: (battle) => ({ next: battle.tick + parameters.intervalTicks }),
        onTick(battle, self) {
            if (battle.tick < self.state.next) {
                return battle;
            }

            battle = effects.setState(battle, ref(self), {
                next: battle.tick + parameters.intervalTicks,
            });

            return skill.recover(battle, self.ref.host, "EXTERNAL", 1).state;
        },
    };

    return effects.composeEffect(mode(enhanced), [
        supportAura(device, charge, skill.hasSkill),
        degeneration(parameters),
    ]);
}

type Mode = effects.Definition<object, DeviceHost>;

function enhance(
    battle: State,
    host: Ref<DeviceHost>,
    active: skill.ActivationRef,
    enhanced: Mode,
) {
    return effects.install(battle, host, enhanced, {
        ...permanent,
        source: active.host,
        scopes: [active],
    }).state;
}

export function enhanceAll(battle: State, active: skill.ActivationRef, id: string, enhanced: Mode) {
    for (const reference of deployedDevices(battle, active.host, id)) {
        const unit = reference.get(battle);
        if (unit !== undefined && living(unit)) {
            battle = enhance(battle, ref(unit), active, enhanced);
        }
    }

    return battle;
}

function platform(owner: Owner, device: Device, normal: Mode, enhanced: Mode) {
    return {
        ...deviceBase(owner, device, (battle, host, source) => {
            const initial = { ...permanent, source, scopes: [source] };
            battle = effects.install(battle, host, invincible, initial).state;
            battle = effects.install(battle, host, healFree, initial).state;
            battle = effects.install(battle, host, normal, initial).state;
            const active = source.get(battle)?.skill.activation;

            return active?.lifecycle === "ACTIVE"
                ? enhance(battle, host, ref(active), enhanced)
                : battle;
        }),
        side: { value: "ALLY" } as const,
        targetable: targetable("DEVICE", "CREATION_ORDER", device.attributes.taunt),
    };
}

export function createFirepower(owner: Owner, device: Firepower) {
    return platform(owner, device, firepowerMode(device, false), firepowerMode(device, true));
}

export function createSupply(owner: Owner, device: Supply) {
    return platform(owner, device, supplyMode(device, false), supplyMode(device, true));
}
