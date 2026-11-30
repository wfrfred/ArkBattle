import type { State as BattleState } from "../../../../../core/battle/index.js";
import { cardForUnit } from "../../../../../core/battle/deployment/index.js";
import * as card from "../../../../../core/battle/deployment/deck/card/index.js";
import { replace } from "../../../../../core/battle/deployment/deck/operations.js";
import { cancel, receiving } from "../../../../../core/battle/resource/hp/decrease.js";
import { get as getTile } from "../../../../../core/battlefield/map/map.js";
import { at as occupancyAt } from "../../../../../core/battlefield/occupancy.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { invincible, healFree } from "../../../../../core/effects/protection.js";
import { Tile } from "../../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../../core/hook.js";
import { available } from "../../../../../core/lifetime/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { hasClassification } from "../../../../../core/unit/capability/classification/index.js";
import { hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import {
    allowsRestrictions,
    hasTargetable,
} from "../../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import {
    entered,
    ref,
    remove,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import * as capabilities from "../../../../common/capabilities.js";
import { normal as normalSite } from "../../../../terrain/condition.js";
import { tokenId, type MachineParameters } from "./parameters.js";

type Owner =
    | { readonly type: "CARD"; readonly reference: Ref<card.Card> }
    | { readonly type: "UNIT"; readonly reference: Ref<Unit> };

function ownerOf(battle: BattleState, host: Ref<Unit>): Owner {
    const reference = cardForUnit(battle, host);

    return reference === null ? { type: "UNIT", reference: host } : { type: "CARD", reference };
}

function activeOwner(battle: BattleState, owner: Owner): Ref<Unit> | undefined {
    if (owner.type === "UNIT") {
        return owner.reference.get(battle)?.lifecycle === "ACTIVE" ? owner.reference : undefined;
    }

    return owner.reference
        .get(battle)
        ?.units.find((unit) => unit.get(battle)?.lifecycle === "ACTIVE");
}

function machineCard(battle: BattleState, owner: Owner): card.Card | undefined {
    return card
        .all(battle)
        .find(
            (candidate) =>
                candidate.unitDefinition.id === tokenId &&
                "machineOwner" in candidate.unitDefinition &&
                candidate.unitDefinition.machineOwner === owner.reference,
        );
}

export function recharge(battle: BattleState, host: Ref<Unit>, count: number): BattleState {
    const current = machineCard(battle, ownerOf(battle, host));

    return current === undefined ? battle : replace(battle, card.supply.recharge(current, count));
}

export function endSupply(battle: BattleState, host: Ref<Unit>): BattleState {
    const current = machineCard(battle, ownerOf(battle, host));

    return current === undefined
        ? battle
        : replace(battle, card.supply.consume(current, current.supply.stock));
}

export function initializeSupply(
    battle: BattleState,
    host: Ref<Unit>,
    parameters: MachineParameters,
): BattleState {
    const owner = ownerOf(battle, host);
    const existing = machineCard(battle, owner);
    if (existing !== undefined) {
        const empty = card.supply.consume(existing, existing.supply.stock);

        return replace(
            battle,
            card.supply.setCooldown(card.supply.recharge(empty, parameters.initialStock), 0),
        );
    }

    const initialized = card.initialize(battle, {
        unitDefinition: machine(owner, parameters),
        definition: {
            policy: "DEFAULT",
            dp: { parameters: card.dp.create({ cost: parameters.attributes.cost }) },
            slot: 0,
            supply: {
                stock: parameters.initialStock,
                stockLimit: parameters.stockLimit,
                activeLimit: parameters.activeLimit,
                consumption: 1,
                cooldown: secondsToTicks(parameters.attributes.redeployTime),
            },
            restrictions: [
                {
                    id: "roberta/machine-deployment",
                    group: null,
                    value: {
                        allows(current, { request }) {
                            const tile = getTile(current.battlefield.map, request.tilePosition);

                            return (
                                activeOwner(current, owner) !== undefined &&
                                tile !== undefined &&
                                (tile.state.siteCondition === null ||
                                    tile.state.siteCondition === normalSite)
                            );
                        },
                    },
                },
            ],
            hooks: Hooks.empty(),
            initialize: (current) => ({ state: current, value: {} }),
        },
    });

    return card.add(initialized.state, initialized.value);
}

type Host = Unit & vitality.Vitality;

interface AuraState {
    readonly charges: number;
    readonly target: Ref<Host> | null;
    readonly defense: Ref<effects.Effect> | null;
    readonly shield: Ref<effects.Effect> | null;
}

const MACHINE_SHIELD_ID = "roberta/machine-shield";

export function isMachineShield(effect: effects.Effect): effect is effects.Effect<object, Host> {
    return effect.definition.id === MACHINE_SHIELD_ID;
}

function machineShield(
    auraRef: Ref<effects.Effect<AuraState, Unit>>,
): effects.Definition<object, Host> {
    return {
        id: MACHINE_SHIELD_ID,
        group: { id: MACHINE_SHIELD_ID, type: "DEFAULT", priority: 0 },
        initialize: () => ({}),
        onInstall(battle, self) {
            const reference = effects.ref(self);

            return update(
                battle,
                self.ref.host,
                setHook(receiving, {
                    id: `@effect/${self.id}/${MACHINE_SHIELD_ID}`,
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
                            shield: charges === 0 ? null : inventory.state.shield,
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
                removeHook(receiving, `@effect/${self.id}/${MACHINE_SHIELD_ID}`),
            ),
    };
}

function defenseBonus(ratio: number): effects.Definition<object, Host> {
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
): Ref<Host> | null {
    if (!hasOccupancy(machine)) {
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
            hasClassification(target) &&
            target.definition.classification.side === "ALLY" &&
            (target.definition.classification.type === "OPERATOR" ||
                target.definition.classification.type === "SUMMON") &&
            hasTargetable(target) &&
            target.targetable.category === "DEFAULT" &&
            allowsRestrictions(battle, machine)(target) &&
            vitality.hasVitality(target) &&
            vitality.isAlive(target)
        ) {
            return ref(target);
        }
    }

    return null;
}

function aura(parameters: MachineParameters): effects.Definition<AuraState, Unit> {
    const defense = defenseBonus(parameters.defense);

    function refresh(battle: BattleState, self: effects.Effect<AuraState, Unit>): BattleState {
        const source = self.ref.host.get(battle);
        if (source === undefined) {
            return battle;
        }

        const target = findTarget(battle, source, parameters);
        if (target === self.state.target) {
            return battle;
        }

        const reference = ref(self);
        const previous = self.state;
        battle = effects.setState(battle, reference, {
            ...previous,
            target,
            defense: null,
            shield: null,
        });

        for (const child of [previous.defense, previous.shield]) {
            if (child?.get(battle) !== undefined) {
                battle = effects.remove(battle, child);
            }
        }

        const current = reference.get(battle);
        if (target === null || current?.lifecycle !== "ACTIVE") {
            return battle;
        }

        const initial = {
            source: self.ref.host,
            scopes: [reference],
            expiration: { type: "INFINITE" } as const,
            enabled: true,
        };
        const buff = effects.install(battle, target, defense, initial);
        battle = buff.state;
        const withDefense = reference.get(battle);
        if (withDefense?.lifecycle !== "ACTIVE") {
            return battle;
        }

        battle = effects.setState(battle, reference, { ...withDefense.state, defense: buff.value });

        if (withDefense.state.charges === 0) {
            return battle;
        }

        const protectedTarget = effects.install(battle, target, machineShield(reference), initial);
        const latest = reference.get(protectedTarget.state);

        return latest?.lifecycle === "ACTIVE"
            ? effects.setState(protectedTarget.state, reference, {
                  ...latest.state,
                  shield: protectedTarget.value,
              })
            : protectedTarget.state;
    }

    return {
        id: "roberta/machine-aura",
        group: null,
        initialize: () => ({
            charges: parameters.charges,
            target: null,
            defense: null,
            shield: null,
        }),
        onEnable: refresh,
        onTick: refresh,
        onEnd(battle, self) {
            return self.ref.host.get(battle)?.lifecycle === "ACTIVE"
                ? remove(battle, self.ref.host, { reason: "DEATH", killer: null })
                : battle;
        },
    };
}

function machine(owner: Owner, parameters: MachineParameters) {
    const definition = {
        id: tokenId,
        machineOwner: owner.reference,
        classification: {
            type: "SUMMON",
            side: "ALLY",
            subProfession: null,
            groupTags: [],
        } as const,
        targetable: capabilities.targetable("DEVICE", parameters.attributes.taunt),
        vitality: capabilities.vitality(parameters.attributes),
        layer: { type: "GROUND" } as const,
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.25 } } as const,
        occupancy: { slot: "OCCUPANT" } as const,
        deployable: { retreatRestrictions: [], refund: null },
        hooks: Hooks.empty().set(entered, {
            id: "roberta/machine-entered",
            priority: -1,
            invoke(battle, self) {
                const host = ref(self);
                const source = activeOwner(battle, owner);
                if (source === undefined || !hasTargetable(self)) {
                    return { state: remove(battle, host, { reason: "SCRIPT" }), value: undefined };
                }

                const initial = {
                    source,
                    scopes: [source],
                    expiration: { type: "INFINITE" } as const,
                    enabled: true,
                };
                battle = effects.install(battle, ref(self), invincible, initial).state;
                battle = effects.install(battle, host, healFree, initial).state;
                battle = effects.install(battle, host, aura(parameters), {
                    ...initial,
                    expiration: {
                        type: "DURATION",
                        duration: parameters.durationTicks,
                        remaining: parameters.durationTicks,
                        rate: 1,
                    },
                }).state;

                return { state: battle, value: undefined };
            },
        }),
    };

    return definition;
}
