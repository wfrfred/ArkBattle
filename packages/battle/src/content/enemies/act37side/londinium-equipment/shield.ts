import type { State as BattleState } from "../../../../core/battle/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { isTrembling } from "../../../../core/effects/abnormal/index.js";
import { receivingEffect } from "../../../../core/effects/damage-receiving.js";
import { barrier } from "../../../../core/effects/protection/index.js";
import { World } from "../../../../core/geometry/coordinate.js";
import { hasFacing, sign } from "../../../../core/unit/capability/facing/index.js";
import { ref, type Unit } from "../../../../core/unit/index.js";
import { attackBonus, type Holder } from "./bonus.js";
import type { Parameters } from "./parameters.js";
import { enemyWand } from "./wand.js";

export interface Access {
    readonly protection: "FRONT" | "REAR";
    readonly ready: boolean;
}

const accessId = "londinium-equipment/access";

export function equipmentAccess(
    protection: Access["protection"],
): effects.Definition<Access, Unit> {
    return {
        id: accessId,
        group: { id: accessId, type: "UNIQUE" },
        initialize: () => ({ protection, ready: false }),
    };
}

export function accessFor(battle: BattleState, host: Ref<Unit>) {
    return effects
        .forHost(battle, host)
        .find(
            (effect): effect is effects.Effect<Access, Unit> =>
                effect.definition.id === accessId && effect.lifecycle === "ACTIVE",
        );
}

export function grantPickup(battle: BattleState, host: Ref<Unit>) {
    const current = accessFor(battle, host);

    return current
        ? effects.setState(battle, ref(current), { ...current.state, ready: true })
        : battle;
}

export interface Equipment {
    readonly id: Parameters["id"];
    readonly damageType: "ARTS" | null;
}

const shieldId = "londinium-equipment/shield";

export function heldEquipment(battle: BattleState, host: Ref<Unit>) {
    return effects
        .forHost(battle, host)
        .find(
            (effect): effect is effects.Effect<Equipment, Holder> =>
                effect.definition.id === shieldId && effect.lifecycle === "ACTIVE",
        )?.state;
}

function directionalProtection(reduction: number) {
    return receivingEffect(
        "londinium-equipment/directional-protection",
        null,
        () => ({}),
        1000,
        (battle, self, { request, basis }, pending) => {
            const owner = self.ref.host.get(battle);
            const source = request.source?.get(battle);
            const eligible = accessFor(battle, self.ref.host);
            if (
                pending.type !== "NORMAL" ||
                (basis.type !== "PHYSICAL" && basis.type !== "ARTS") ||
                !owner ||
                !hasFacing(owner) ||
                !source ||
                !eligible
            ) {
                return { state: battle, value: pending };
            }

            const distance = World.toTile(source.position)[0] - World.toTile(owner.position)[0];
            const facing = distance * sign(owner.facing.direction);

            return {
                state: battle,
                value: (eligible.state.protection === "FRONT" ? facing > 0 : facing < 0)
                    ? { ...pending, amount: pending.amount * (1 - reduction) }
                    : pending,
            };
        },
    );
}

function equipmentBenefit(parameters: Parameters) {
    switch (parameters.id) {
        case "enemy_10028_vtswd":
            return attackBonus(parameters.enemyAttack);

        case "enemy_10029_vtshld":
            return directionalProtection(parameters.reduction);

        case "enemy_10030_vtwand":
            return enemyWand(parameters.disarmTicks);
    }
}

export function shield(parameters: Parameters) {
    const root: effects.Definition<Equipment, Holder> = {
        id: shieldId,
        group: { id: shieldId, type: "DEFAULT", priority: 0 },
        initialize: () => ({
            id: parameters.id,
            damageType: parameters.id === "enemy_10030_vtwand" ? "ARTS" : null,
        }),
        onInstall(battle, self) {
            const current = accessFor(battle, self.ref.host);

            return current
                ? effects.setState(battle, ref(current), { ...current.state, ready: false })
                : battle;
        },
        onEnd: (battle, self) => grantPickup(battle, self.ref.host),
    };
    const amplification = receivingEffect(
        "londinium-equipment/tremble",
        null,
        () => ({}),
        0,
        (battle, self, _context, pending) => ({
            state: battle,
            value:
                pending.type === "NORMAL" && isTrembling(battle, self.ref.host)
                    ? { ...pending, amount: pending.amount * parameters.trembleScale }
                    : pending,
        }),
    );

    // 同优先级先按当前战栗修正，再由标准屏障消耗额度。
    const pool = barrier(parameters.barrier);
    const protection: typeof pool = {
        ...pool,
        onEnd(battle, self, reason) {
            battle = pool.onEnd?.(battle, self, reason) ?? battle;

            return reason === "DEPLETED"
                ? effects.remove(battle, self.componentOf!, reason)
                : battle;
        },
    };

    const benefit = equipmentBenefit(parameters);

    return effects.composeEffect(root, [benefit, amplification, protection]);
}
