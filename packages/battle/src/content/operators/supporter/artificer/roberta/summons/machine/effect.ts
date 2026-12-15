import { inCategories } from "../../../../../../../core/battle/targeting/index.js";
import type { State as BattleState } from "../../../../../../../core/battle/index.js";
import { cancel, receiving } from "../../../../../../../core/battle/resource/hp/decrease.js";
import { get as getTile } from "../../../../../../../core/battlefield/map/map.js";
import { at as occupancyAt } from "../../../../../../../core/battlefield/occupancy.js";
import { create as modifier } from "../../../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../../../core/common/ref.js";
import * as effects from "../../../../../../../core/effect/index.js";
import { invincible, healFree } from "../../../../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../../../../core/hook.js";
import { Tile } from "../../../../../../../core/geometry/coordinate.js";
import { available } from "../../../../../../../core/lifetime/index.js";
import {
    side,
    profession,
} from "../../../../../../../core/unit/capability/classification/index.js";
import { hasOccupancy } from "../../../../../../../core/unit/capability/occupancy/index.js";
import { isPresent } from "../../../../../../../core/unit/capability/presence/index.js";
import {
    allowsRestrictions,
    hasTargetable,
} from "../../../../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../../../../core/unit/capability/vitality/index.js";
import {
    entered,
    ref,
    remove,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../../../../core/unit/index.js";
import type { MachineParameters } from "../../parameters.js";

const allySide = side("ALLY");
const eligibleProfession = profession(
    [
        "VANGUARD",
        "GUARD",
        "DEFENDER",
        "SNIPER",
        "CASTER",
        "MEDIC",
        "SUPPORTER",
        "SPECIALIST",
        "TOKEN",
    ],
    false,
);

const inDefaultCategory = inCategories(["DEFAULT"]);

export type MachineShieldHost = Unit & vitality.Vitality;

interface Contact {
    readonly target: Ref<MachineShieldHost>;
    readonly defense: Ref<effects.Effect> | null;
    readonly shield: Ref<effects.Effect> | null;
}

interface AuraState {
    readonly charges: number;
    readonly contact: Contact | null;
}

export type MachineShieldDefinition = effects.Definition<object, MachineShieldHost>;

export type MachineShieldEffect = effects.Effect<object, MachineShieldHost>;

export const MACHINE_SHIELD = "roberta/machine-shield";

export function isMachineShield(effect: effects.Effect): effect is MachineShieldEffect {
    return effect.definition.id === MACHINE_SHIELD;
}

function machineShield(auraRef: Ref<effects.Effect<AuraState, Unit>>): MachineShieldDefinition {
    return {
        id: MACHINE_SHIELD,
        group: { id: MACHINE_SHIELD, type: "DEFAULT", priority: 0 },
        initialize: () => ({}),
        onInstall(battle, self) {
            const reference = effects.ref(self);

            return update(
                battle,
                self.ref.host,
                setHook(receiving, {
                    id: `@effect/${self.id}/${MACHINE_SHIELD}`,
                    priority: 1000,
                    invoke(current, context, pending) {
                        const inventory = auraRef.get(current);
                        if (
                            reference.get(current)?.lifecycle !== "ACTIVE" ||
                            context.type !== "DAMAGE" ||
                            context.request.nature === "LOSS" ||
                            pending.type === "CANCELLED" ||
                            pending.amount <= 0 ||
                            inventory?.lifecycle !== "ACTIVE" ||
                            inventory.state.contact?.target !== self.ref.host ||
                            !available(current, auraRef) ||
                            inventory.state.charges <= 0
                        ) {
                            return { state: current, value: pending };
                        }

                        const value = cancel(pending, "BLOCKED", context.forbidden);
                        if (value.type !== "CANCELLED") {
                            return { state: current, value };
                        }

                        const charges = inventory.state.charges - 1;
                        current = effects.setState(current, auraRef, {
                            ...inventory.state,
                            charges,
                        });

                        return {
                            state:
                                charges === 0
                                    ? effects.remove(current, reference, "DEPLETED")
                                    : current,
                            value,
                        };
                    },
                }),
            );
        },
        onEnd: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(receiving, `@effect/${self.id}/${MACHINE_SHIELD}`),
            ),
    };
}

function defenseBonus(ratio: number): effects.Definition<object, MachineShieldHost> {
    return {
        id: "roberta/machine-defense",
        group: { id: "roberta/machine-defense", type: "DEFAULT", priority: 0 },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.setContribution("defense", {
                    id: "roberta/machine-defense",
                    group: null,
                    value: [modifier({ multiplier: ratio })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.removeContribution("defense", "roberta/machine-defense"),
            ),
    };
}

function findTarget(
    battle: BattleState,
    machine: Unit,
    parameters: MachineParameters,
): Ref<MachineShieldHost> | null {
    if (!isPresent(machine) || !hasOccupancy(machine)) {
        return null;
    }

    const { tile, direction } = machine.occupancy;

    for (const offset of parameters.range) {
        const rotated = Tile.rotate(offset, direction ?? "RIGHT");
        const position = [tile[0] + rotated[0], tile[1] + rotated[1]] as const;
        const target = occupancyAt(battle.battlefield, position)?.occupant?.get(battle);
        const placement = getTile(battle.battlefield.map, position)?.state.placement;
        if (
            target?.lifecycle === "ACTIVE" &&
            isPresent(target) &&
            (placement === "MELEE" || placement === "ALL") &&
            allySide(target) &&
            eligibleProfession(target) &&
            inDefaultCategory(target) &&
            allowsRestrictions(battle, machine)(target) &&
            vitality.hasVitality(target) &&
            vitality.isAlive(target)
        ) {
            return ref(target);
        }
    }

    return null;
}

function leaveContact(battle: BattleState, self: effects.Effect<AuraState, Unit>): BattleState {
    const { contact } = self.state;
    if (contact === null) {
        return battle;
    }

    battle = effects.setState(battle, effects.ref(self), { ...self.state, contact: null });

    for (const child of [contact.defense, contact.shield]) {
        if (child !== null) {
            battle = effects.remove(battle, child);
        }
    }

    return battle;
}

function aura(parameters: MachineParameters): effects.Definition<AuraState, Unit> {
    const defense = defenseBonus(parameters.defense);

    function refresh(battle: BattleState, self: effects.Effect<AuraState, Unit>): BattleState {
        const source = self.ref.host.get(battle);
        const target = source === undefined ? null : findTarget(battle, source, parameters);
        if (target === (self.state.contact?.target ?? null)) {
            return battle;
        }

        const reference = effects.ref(self);
        battle = leaveContact(battle, self);
        const current = reference.get(battle);
        if (target === null || current?.lifecycle !== "ACTIVE" || current.state.contact !== null) {
            return battle;
        }

        const contact: Contact = { target, defense: null, shield: null };
        battle = effects.setState(battle, reference, { ...current.state, contact });
        const initial = {
            source: self.ref.host,
            scopes: [reference],
            resistable: false,
            durable: false,
            expiration: { type: "INFINITE" } as const,
            enabled: true,
        };
        const installedDefense = effects.install(battle, target, defense, initial);
        battle = installedDefense.state;
        const withDefense = reference.get(battle);
        if (withDefense?.lifecycle !== "ACTIVE" || withDefense.state.contact !== contact) {
            return installedDefense.value === null
                ? battle
                : effects.remove(battle, installedDefense.value);
        }

        const defenseContact = { ...contact, defense: installedDefense.value };
        battle = effects.setState(battle, reference, {
            ...withDefense.state,
            contact: defenseContact,
        });

        if (withDefense.state.charges === 0) {
            return battle;
        }

        const installedShield = effects.install(battle, target, machineShield(reference), initial);
        const withShield = reference.get(installedShield.state);

        if (withShield?.lifecycle !== "ACTIVE" || withShield.state.contact !== defenseContact) {
            return installedShield.value === null
                ? installedShield.state
                : effects.remove(installedShield.state, installedShield.value);
        }

        return effects.setState(installedShield.state, reference, {
            ...withShield.state,
            contact: { ...defenseContact, shield: installedShield.value },
        });
    }

    return {
        id: "roberta/machine-aura",
        group: null,
        initialize: () => ({
            charges: parameters.charges,
            contact: null,
        }),
        onEnable: refresh,
        onDisable: (battle, self) =>
            self.lifecycle === "INACTIVE" ? leaveContact(battle, self) : battle,
        onTick: refresh,
        onEnd(battle, self) {
            return self.ref.host.get(battle)?.lifecycle === "ACTIVE"
                ? remove(battle, self.ref.host, { reason: "DEATH", killer: null })
                : battle;
        },
    };
}

export function hooks(
    resolveOwner: (battle: BattleState) => Ref<Unit> | undefined,
    parameters: MachineParameters,
) {
    const protection = aura(parameters);

    return Hooks.empty().set(entered, {
        id: "roberta/machine-entered",
        priority: -1,
        invoke(battle, self) {
            const host = ref(self);
            const source = resolveOwner(battle);
            if (source === undefined || !hasTargetable(self)) {
                return { state: remove(battle, host, { reason: "SCRIPT" }), value: undefined };
            }

            const initial = {
                source,
                scopes: [source],
                resistable: false,
                durable: false,
                expiration: { type: "INFINITE" } as const,
                enabled: true,
            };
            battle = effects.install(battle, ref(self), invincible, initial).state;
            battle = effects.install(battle, host, healFree, initial).state;
            battle = effects.install(battle, host, protection, {
                ...initial,
                expiration: effects.duration(parameters.durationTicks),
            }).state;

            return { state: battle, value: undefined };
        },
    });
}
