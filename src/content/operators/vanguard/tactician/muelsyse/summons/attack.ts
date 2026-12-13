import type { State as BattleState } from "../../../../../../core/battle/index.js";
import { int } from "../../../../../../core/battle/rng.js";
import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { damage, decrease } from "../../../../../../core/battle/resource/hp/index.js";
import { topK } from "../../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import { resolveAttack } from "../../../../../../core/unit/capability/offense/index.js";
import {
    canReceiveHp,
    type Vitality,
} from "../../../../../../core/unit/capability/vitality/index.js";
import { all, update, setHook, removeHook, type Unit } from "../../../../../../core/unit/index.js";
import {
    createPrepared,
    faceTarget,
    roundHit,
    type AttackTiming,
} from "../../../../../common/actions/attack.js";
import { hatred } from "../../../../../common/targeting.js";
import * as steal from "../../../../../common/effects/steal.js";
import type { Parameters } from "../parameters.js";
import { flowRange, isMain, imprint, type Main, type Flow } from "./flow.js";

export function createTheft(flow: Parameters["flow"]) {
    const attack = steal.createAttack("muelsyse/steal-attack", flow.stealAttack, flow.attackLimit);
    const defense = steal.createDefense(
        "muelsyse/steal-defense",
        flow.stealDefense,
        flow.defenseLimit,
    );

    return {
        clear: (battle: BattleState, host: Ref<Main>) =>
            defense.clear(attack.clear(battle, host), host),
        strike(battle: BattleState, host: Ref<Flow>, request: damage.Request) {
            const id = "muelsyse/melee-theft";
            battle = update(
                battle,
                host,
                setHook(decrease.settling, {
                    id,
                    priority: 0,
                    accepts: (_battle, _context, pending) => pending.type !== "CANCELLED",
                    invoke(battle, context, pending) {
                        if (context.request === request) {
                            battle = attack.apply(battle, host, request.target, []);
                            battle = defense.apply(battle, host, request.target, []);
                        }

                        return { state: battle, value: pending };
                    },
                }),
            );
            battle = damage.deal(battle, request).state;

            return host.get(battle)
                ? update(battle, host, removeHook(decrease.settling, id))
                : battle;
        },
    };
}

export interface RangedMode {
    readonly randomDoubleShot: boolean;
    readonly onCast?: (
        battle: BattleState,
        host: Ref<Flow>,
        target: Ref<Unit & Vitality>,
    ) => BattleState;
}

interface Round {
    readonly type: "PHYSICAL" | "ARTS";
    readonly mode: "MELEE" | "RANGED" | null;
}

const normal: AttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 24,
    minScale: 0.1,
    maxScale: 1,
    triggers: [{ type: "RELEASE", offsetTicks: 9 }],
};
const doubleShotTiming: AttackTiming = {
    ...normal,
    triggers: [
        { type: "RELEASE", offsetTicks: 9 },
        { type: "RELEASE", offsetTicks: 10 },
    ],
};

function candidates(battle: BattleState, source: Flow) {
    const range = targeting.inRange(source.position, flowRange(source));

    return all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(imprint(source) ? ["GROUND", "AIR"] : ["GROUND"]))
        .filter(
            (target) =>
                range(target) ||
                source.blocker.relations.some((entry) => entry.blocked === target.ref),
        );
}

export function createNormal(
    theft: ReturnType<typeof createTheft>,
    count: (battle: BattleState, host: Ref<Main>) => BattleState,
    ranged: (battle: BattleState, host: Ref<Flow>) => RangedMode | null,
) {
    return createPrepared<object, Round, Flow>({
        id: "normal-attack",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const source = host.get(battle)!;
            const copy = imprint(source);
            const type = copy?.damage ?? "ARTS";
            const mode = copy?.mode ?? null;
            const pool = candidates(battle, source);
            if (mode === "RANGED" && ranged(battle, host)?.randomDoubleShot) {
                const choices = pool.toArray();
                if (!choices.length) {
                    return { state: battle, value: null };
                }

                const first = int(battle, choices.length);

                return {
                    state: first.state,
                    value: {
                        targets: [ref(choices[first.value]!)],
                        timing: doubleShotTiming,
                        hitType: type,
                        data: { type, mode },
                    },
                };
            }

            const blocked = targeting.blockedFirst(source);
            const priority = hatred(battle);
            const targets = topK(pool, 1, (a, b) => blocked(a, b) || priority(a, b)).map(ref);

            return {
                state: battle,
                value: { targets, timing: normal, hitType: type, data: { type, mode } },
            };
        },
        onStart: faceTarget,
        output(battle, host, self, _action, index) {
            const source = host.get(battle)!;
            const { round } = self.state;
            let target = round.targets[0];
            if (index > 0) {
                const choices = candidates(battle, source).toArray();
                if (!choices.length) {
                    return battle;
                }

                const selected = int(battle, choices.length);
                battle = selected.state;
                target = ref(choices[selected.value]!);
            }

            if (!canReceiveHp(battle, target)) {
                return battle;
            }

            const { type, mode } = round.data;
            if (mode === "RANGED") {
                const active = ranged(battle, host);
                if (active?.onCast) {
                    battle = active.onCast(battle, host, target);
                }
                if (isMain(source) && ref(self).get(battle)?.lifecycle === "ACTIVE") {
                    battle = count(battle, ref(source));
                }
            }

            const current = host.get(battle);
            if (current?.lifecycle !== "ACTIVE" || ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const request = damage.createRequest({
                source: host,
                target,
                applyWay: "MELEE",
                attackHit: roundHit(round),
                parameters: { type, attack: { power: resolveAttack(battle, current) } },
            });

            return mode === "MELEE"
                ? theft.strike(battle, host, request)
                : damage.deal(battle, request).state;
        },
    });
}
