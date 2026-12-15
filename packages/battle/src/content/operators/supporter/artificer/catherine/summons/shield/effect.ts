import type { State as BattleState } from "../../../../../../../core/battle/index.js";
import * as damage from "../../../../../../../core/battle/resource/hp/damage/index.js";
import { inCategories } from "../../../../../../../core/battle/targeting/index.js";
import { at as occupancyAt } from "../../../../../../../core/battlefield/occupancy.js";
import type { Ref } from "../../../../../../../core/common/ref.js";
import * as effects from "../../../../../../../core/effect/index.js";
import { isEffectiveEffect } from "../../../../../../../core/effects/abnormal/rules.js";
import {
    barrier,
    setBarrierAmount,
    isBarrier,
    invincible,
    healFree,
} from "../../../../../../../core/effects/protection/index.js";
import { Tile } from "../../../../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../../../../core/hook.js";
import {
    side,
    profession,
} from "../../../../../../../core/unit/capability/classification/index.js";
import { hasOccupancy } from "../../../../../../../core/unit/capability/occupancy/index.js";
import { hasSkill } from "../../../../../../../core/unit/capability/skill/index.js";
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
import { contactAura } from "../../../../../../common/aura.js";
import type { DeviceParameters } from "../../parameters.js";

export type ShieldHost = Unit & vitality.Vitality;

const SHIELD = "catherine/device-shield";
const allies = side("ALLY");
const eligibleProfession = profession(
    ["VANGUARD", "GUARD", "DEFENDER", "SNIPER", "CASTER", "MEDIC", "SUPPORTER", "SPECIALIST"],
    false,
);
const defaultCategory = inCategories(["DEFAULT"]);

export interface ShieldState {
    readonly owner: Ref<Unit>;
    readonly barrier: Ref<effects.Effect<object, ShieldHost>> | null;
    readonly due: number;
    readonly capRatio: number;
    readonly recoveryRatio: number;
}

export type ShieldEffect = effects.Effect<ShieldState, ShieldHost>;

export type ShieldDefinition = effects.Definition<ShieldState, ShieldHost>;

const infinite = {
    resistable: false,
    durable: false,
    expiration: { type: "INFINITE" } as const,
    enabled: true,
};

function isShield(effect: effects.Effect): effect is ShieldEffect {
    return effect.definition.id === SHIELD;
}

function ownerHp(battle: BattleState, self: ShieldEffect): number | null {
    const owner = self.state.owner.get(battle);

    return owner?.lifecycle === "ACTIVE" && vitality.hasVitality(owner)
        ? vitality.resolveMaxHp(owner.definition.vitality, owner.vitality)
        : null;
}

export function activeShield(battle: BattleState, target: Ref<Unit>): ShieldEffect | undefined {
    return effects.forHost(battle, target).find((effect): effect is ShieldEffect => {
        if (!isShield(effect) || !isEffectiveEffect(battle, effect)) {
            return false;
        }

        const child = effect.state.barrier?.get(battle);

        return child !== undefined && isBarrier(child) && isEffectiveEffect(battle, child);
    });
}

export function shieldAmount(battle: BattleState, target: Ref<Unit>): number {
    const child = activeShield(battle, target)?.state.barrier?.get(battle);

    return child !== undefined && isBarrier(child) ? child.state.amount : 0;
}

export function refill(
    battle: BattleState,
    reference: Ref<ShieldEffect>,
    ratio?: number,
): BattleState {
    const current = reference.get(battle);
    if (current === undefined || !isEffectiveEffect(battle, current)) {
        return battle;
    }

    const amount = current.state.barrier?.get(battle);
    const hp = ownerHp(battle, current);
    if (
        amount === undefined ||
        !isBarrier(amount) ||
        !isEffectiveEffect(battle, amount) ||
        hp === null
    ) {
        return battle;
    }

    return setBarrierAmount(
        battle,
        ref(amount),
        Math.min(
            hp * current.state.capRatio,
            amount.state.amount + hp * (ratio ?? current.state.recoveryRatio),
        ),
    );
}

function shield(parameters: DeviceParameters, owner: Ref<Unit>): ShieldDefinition {
    const resetDelay = parameters.delayTicks + parameters.intervalTicks;

    return {
        id: SHIELD,
        group: { id: SHIELD, type: "DEFAULT", priority: 0 },
        initialize: () => ({
            owner,
            barrier: null,
            due: 0,
            capRatio: parameters.capRatio,
            recoveryRatio: parameters.recoveryRatio,
        }),
        onEnable(battle, self) {
            const hp = ownerHp(battle, self);
            if (hp === null) {
                return battle;
            }

            const reference = ref(self);
            const installed = effects.install(
                battle,
                self.ref.host,
                barrier(hp * parameters.capRatio, false, 0),
                {
                    ...infinite,
                    source: self.source,
                    scopes: [reference],
                },
            );
            battle = installed.state;
            const current = reference.get(battle);
            if (current?.lifecycle !== "ACTIVE") {
                return installed.value === null ? battle : effects.remove(battle, installed.value);
            }

            battle = effects.setState(battle, reference, {
                ...current.state,
                barrier: installed.value,
                due: battle.tick + resetDelay,
            });

            return update(
                battle,
                self.ref.host,
                setHook(damage.beforeReceive, {
                    id: `@effect/${self.id}/shield-reset`,
                    priority: 0,
                    invoke(battle, { request }, pending) {
                        const latest = reference.get(battle);

                        return {
                            state:
                                request.nature !== "LOSS" &&
                                latest !== undefined &&
                                isEffectiveEffect(battle, latest)
                                    ? effects.setState(battle, reference, {
                                          ...latest.state,
                                          due: battle.tick + resetDelay,
                                      })
                                    : battle,
                            value: pending,
                        };
                    },
                }),
            );
        },
        onDisable(battle, self) {
            battle = update(
                battle,
                self.ref.host,
                removeHook(damage.beforeReceive, `@effect/${self.id}/shield-reset`),
            );
            battle = effects.setState(battle, ref(self), { ...self.state, barrier: null });

            return self.state.barrier === null
                ? battle
                : effects.remove(battle, self.state.barrier);
        },
        onTick(battle, self) {
            if (battle.tick < self.state.due) {
                return battle;
            }

            const owner = self.state.owner.get(battle);
            battle = effects.setState(battle, ref(self), {
                ...self.state,
                due: battle.tick + parameters.intervalTicks,
            });

            return owner !== undefined &&
                hasSkill(owner) &&
                owner.skill.definition.id === "skchr_cathy_2" &&
                owner.skill.activation?.lifecycle === "ACTIVE"
                ? battle
                : refill(battle, ref(self));
        },
    };
}

function aura(parameters: DeviceParameters, owner: Ref<Unit>) {
    return contactAura(
        "catherine/device-aura",
        shield(parameters, owner),
        (battle, source: Unit) => {
            if (!hasOccupancy(source)) {
                return [];
            }

            const { tile, direction } = source.occupancy;

            return parameters.range.flatMap((offset) => {
                const rotated = Tile.rotate(offset, direction ?? "RIGHT");
                const target = occupancyAt(battle.battlefield, [
                    tile[0] + rotated[0],
                    tile[1] + rotated[1],
                ])?.occupant?.get(battle);

                return target === undefined ? [] : [target];
            });
        },
        (battle, source, target): target is ShieldHost =>
            allies(target) &&
            eligibleProfession(target) &&
            defaultCategory(target) &&
            allowsRestrictions(battle, source)(target) &&
            vitality.hasVitality(target) &&
            vitality.isAlive(target),
    );
}

export function hooks(
    resolveOwner: (battle: BattleState) => Ref<Unit> | undefined,
    parameters: DeviceParameters,
) {
    return Hooks.empty().set(entered, {
        id: "catherine/device-entered",
        priority: -1,
        invoke(battle, self) {
            const host = ref(self);
            const source = resolveOwner(battle);
            if (source === undefined || !hasTargetable(self)) {
                return { state: remove(battle, host, { reason: "SCRIPT" }), value: undefined };
            }

            const protection = aura(parameters, source);
            const initial = { ...infinite, source, scopes: [source] };
            battle = effects.install(battle, ref(self), invincible, initial).state;
            battle = effects.install(battle, host, healFree, initial).state;
            battle = effects.install(
                battle,
                host,
                {
                    ...protection,
                    onEnd(battle, self) {
                        return self.ref.host.get(battle)?.lifecycle === "ACTIVE"
                            ? remove(battle, self.ref.host, { reason: "DEATH", killer: null })
                            : battle;
                    },
                },
                { ...initial, source: host },
            ).state;

            return { state: battle, value: undefined };
        },
    });
}
