import type { State as BattleState } from "../../../../../core/battle/index.js";
import { blockedUnits } from "../../../../../core/battle/blocking/index.js";
import * as ep from "../../../../../core/battle/resource/ep/damage/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { receiving } from "../../../../../core/battle/resource/hp/decrease.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { blocker } from "../../../../../core/unit/capability/blocking/index.js";
import { hasSide } from "../../../../../core/unit/capability/classification/index.js";
import { hasElemental } from "../../../../../core/unit/capability/elemental/index.js";
import { hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import { hasRange, resolveRange } from "../../../../../core/unit/capability/range/index.js";
import { all, ref, type Unit } from "../../../../../core/unit/index.js";
import { presentEnemy } from "../../../../common/targeting.js";
import { elite } from "./attack.js";
import type { Parameters } from "./parameters.js";

function empowered(battle: BattleState, host: Unit) {
    if (!hasSide(host) || !blocker.hasBlocker(host) || !hasOccupancy(host) || !hasRange(host)) {
        return false;
    }

    return (
        blockedUnits(battle, ref(host)).filter(presentEnemy).some(elite) ||
        all(battle)
            .filter(elite)
            .filter(targeting.damage(host)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .some(targeting.inRange(host.position, resolveRange(host)))
    );
}

export function candlelight(talent: NonNullable<Parameters["candle"]>) {
    const id = "viviana/candlelight";

    function scale(battle: BattleState, source: Unit) {
        return empowered(battle, source) ? talent.scale : 1;
    }

    const hooks = Hooks.empty()
        .set(damage.sourceOutput, {
            id,
            priority: 0,
            invoke(battle, { basis, request }, amount) {
                const source = request.source?.get(battle);

                return {
                    state: battle,
                    value:
                        source !== undefined && basis.type === "ARTS" && request.nature !== "LOSS"
                            ? amount * (1 + talent.damage * scale(battle, source))
                            : amount,
                };
            },
        })
        .set(receiving, {
            id,
            priority: 0,
            invoke(battle, context, pending) {
                const host = context.request.target.get(battle);
                if (
                    pending.type !== "NORMAL" ||
                    context.type !== "DAMAGE" ||
                    context.request.nature === "LOSS" ||
                    (context.basis.type !== "PHYSICAL" && context.basis.type !== "ARTS") ||
                    host === undefined
                ) {
                    return { state: battle, value: pending };
                }

                return {
                    state: battle,
                    value: {
                        ...pending,
                        amount: pending.amount * (1 - talent.reduction * scale(battle, host)),
                    },
                };
            },
        });
    if (talent.burn === 0) {
        return hooks;
    }

    return hooks.set(damage.sourceApplied, {
        id,
        priority: 0,
        invoke(battle, { request, basis, received }) {
            const source = request.source?.get(battle);
            const target = request.target.get(battle);
            if (
                source !== undefined &&
                request.nature !== "LOSS" &&
                basis.type === "ARTS" &&
                received.amount > 0 &&
                target !== undefined &&
                hasElemental(target)
            ) {
                battle = ep.deal(battle, {
                    source: request.source,
                    target: ref(target),
                    attackType: "NONE",
                    applyWay: "NONE",
                    nature: "DAMAGE",
                    parameters: {
                        type: "BURN",
                        power: received.amount * talent.burn * scale(battle, source),
                    },
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });
}
