import type { State as BattleState } from "../../../../../core/battle/index.js";
import {
    applyAdjustment,
    type Request,
} from "../../../../../core/battle/resource/hp/adjustment/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { TICKS_PER_SECOND } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import {
    hasProfession,
    hasSide,
} from "../../../../../core/unit/capability/classification/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { all, removeHook, setHook, update, type Unit } from "../../../../../core/unit/index.js";
import { reportAction } from "../../../../common/actions/event.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import type { Parameters } from "./parameters.js";
import type { Specter } from "./unit.js";

function adjust(battle: BattleState, request: Request, id: string) {
    if (request.delta >= 0 || !vitality.canReceiveHp(battle, request.target)) {
        return applyAdjustment(battle, request).state;
    }

    // A nested settlement can change HP after both deltas were sampled.
    battle = update(
        battle,
        request.target,
        setHook(vitality.lossCommitting, {
            id,
            priority: 0,
            accepts: (_battle, context) => context.request === request,
            invoke(battle, _context, pending) {
                const unit = request.target.get(battle)!;
                const cap = vitality.resolveMaxMinusHp(unit.definition.vitality, unit.vitality);

                return {
                    state: battle,
                    value: {
                        hp: Math.max(1, pending.hp),
                        minusHp:
                            cap > 0
                                ? Math.min(pending.minusHp, Math.max(0, cap - 1))
                                : pending.minusHp,
                    },
                };
            },
        }),
    );
    battle = applyAdjustment(battle, request).state;

    return request.target.get(battle) === undefined
        ? battle
        : update(battle, request.target, removeHook(vitality.lossCommitting, id));
}

function delta(unit: Unit & vitality.Vitality, ratioChange: number) {
    return Math.max(
        1 - unit.vitality.health.hp,
        ratioChange * vitality.resolveMaxHp(unit.definition.vitality, unit.vitality),
    );
}

function exchange(
    area: Parameters["area"],
): actions.Definition<object, { activation: skills.ActivationRef }, Specter> {
    const range = fromTiles(area, "RIGHT");

    return {
        id: "specter-the-unchained/exchange",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const active = host.get(battle)!.skill.activation;

            return {
                state: battle,
                value: active?.lifecycle === "ACTIVE" ? { activation: ref(active) } : null,
            };
        },
        onStart(battle, host, self) {
            battle = reportAction(battle, self);
            const source = host.get(battle)!;
            const allies = all(battle)
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(targeting.inRange(source.position, range))
                .filter(vitality.living)
                .filter(isPresent)
                .filter(allowsRestrictions(battle, source))
                .filter(
                    (unit) =>
                        ref(unit) !== host &&
                        hasSide(unit) &&
                        unit.side.value === source.side.value &&
                        hasProfession(unit) &&
                        unit.definition.profession.base !== "TOKEN" &&
                        unit.definition.profession.base !== "TRAP",
                );
            const [ally] = topK(allies, 1, targeting.hpRatio);
            if (!ally) {
                return battle;
            }

            const difference = vitality.hpRatio(ally) - vitality.hpRatio(source);
            const own = {
                target: host,
                source: ref(ally),
                killer: ref(ally),
                delta: delta(source, difference),
            };
            const other = {
                target: ref(ally),
                source: host,
                killer: host,
                delta: delta(ally, -difference),
            };
            const id = `specter-the-unchained/exchange/${host.id}/${self.id}`;
            battle = adjust(battle, own, id);

            return adjust(battle, other, id);
        },
        onTick: (battle, _host, self) =>
            battle.tick >= self.startedAtTick + TICKS_PER_SECOND
                ? actions.finish(battle, ref(self))
                : battle,
    };
}

export function createS1(
    parameters: Extract<Parameters["skill"], { type: "S1" }>,
    area: Parameters["area"],
) {
    const cast = exchange(area);
    const { id, sp, cost, durationTicks, attack } = parameters;
    const bonus = offense.setAttackContribution({
        id,
        group: null,
        value: [modifier({ multiplier: attack })],
    });
    const skill: skills.Definition<object, object, Specter> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            ignoreRestrictions: [],
            cost,
            requirement: cost,
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart(battle, host, self) {
                battle = update(battle, host, bonus);
                battle = resetAttack(battle, host, "normal-attack");
                const unit = host.get(battle);
                if (unit?.lifecycle !== "ACTIVE" || ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                const result = actions.start(battle, ref(unit.action.actions.get(cast)!));

                return result.value === null
                    ? skills.cancel(result.state, ref(self), "EXCHANGE_FAILED")
                    : result.state;
            },
            onEnd(battle, host, self) {
                battle = update(battle, host, offense.removeAttackContribution(id));
                const execution = host.get(battle)?.action.actions.get(cast)?.execution;

                return execution?.lifecycle === "ACTIVE" && execution.state.activation === ref(self)
                    ? actions.cancel(battle, ref(execution), "SKILL_ENDED")
                    : battle;
            },
        },
    };

    return { cast, skill };
}
