import type { State } from "../../../../../../core/battle/index.js";
import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { chain, topK } from "../../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import { fromTiles } from "../../../../../../core/geometry/range.js";
import * as projectiles from "../../../../../../core/projectile/index.js";
import { secondsToTicks } from "../../../../../../core/tick.js";
import { all, type Unit } from "../../../../../../core/unit/index.js";
import * as actions from "../../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../../core/unit/capability/vitality/index.js";
import * as attack from "../../../../../common/actions/attack.js";
import * as paidCast from "../../../../../common/actions/paid-cast.js";
import { melee, retainPrimary } from "../../../../../common/targeting.js";
import { createNormal } from "../../attack.js";
import { timing } from "../combat.js";
import type { S1 } from "../parameters.js";
import type { Ulpianus } from "../unit.js";
import { createNet } from "./net.js";

interface Cast {
    readonly activation: skills.ActivationRef;
    readonly nets: readonly Ref<projectiles.Projectile>[];
    readonly finishAt: number | null;
}

export type Execution = actions.Execution<attack.State<Cast>>;

const recovery = Math.max(secondsToTicks(1), 25);

function input(battle: State, source: Ulpianus, skill: S1) {
    const distance = targeting.distance(source.position);

    return melee(battle, source, fromTiles(skill.range, source.occupancy.direction), 1, (a, b) =>
        distance(b, a),
    )[0];
}

function beginRecovery(battle: State, execution: Ref<Execution>) {
    const current = execution.get(battle);
    if (current?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const { round } = current.state;

    if (round.data.nets.some((net) => net.get(battle)?.lifecycle === "ACTIVE")) {
        return battle;
    }

    return actions.setExecutionState(battle, execution, {
        ...current.state,
        round: { ...round, data: { ...round.data, finishAt: battle.tick + recovery } },
    });
}

export function createS1(skill: S1) {
    const normal = createNormal(timing(16));
    const launch = createNet(skill, beginRecovery);
    const cast = attack.createPrepared<object, Cast, Ulpianus>({
        id: "ulpianus/s1-net",
        normalAttack: false,
        period: { type: "FIXED", ticks: 0 },
        applyWay: "RANGED",
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const source = host.get(battle)!;
            const active = source.skill.activation;
            const primary = input(battle, source, skill);
            if (!primary || active?.lifecycle !== "ACTIVE") {
                return { state: battle, value: null };
            }

            const center = primary.get(battle)!.position;
            const distance = targeting.distance(source.position);
            const candidates = all(battle)
                .filter(targeting.damage(source)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND"]))
                .filter(
                    targeting.inRange(center, [{ type: "CIRCLE", offset: [0, 0], radius: 0.8 }]),
                );
            const targets = topK(
                candidates,
                skill.targets,
                chain(targeting.blockedFirst(source), (a: Unit, b: Unit) => distance(b, a)),
            ).map(ref);

            return {
                state: battle,
                value: {
                    targets: retainPrimary(battle, targets, primary),
                    hitType: "PHYSICAL",
                    timing: {
                        type: "FIXED",
                        durationTicks: 35,
                        triggers: [{ type: "RELEASE", offsetTicks: 23 }],
                    },
                    data: { activation: ref(active), nets: [], finishAt: null },
                },
            };
        },
        onStart: attack.faceTarget,
        output(battle, host, self) {
            const { round } = self.state;
            const nets: Ref<projectiles.Projectile>[] = [];

            for (const target of round.targets) {
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                const created = launch(battle, host, target, ref(self), attack.roundHit(round));
                battle = created.state;
                nets.push(created.value);
            }

            return actions.setExecutionState(battle, ref(self), {
                ...self.state,
                round: {
                    ...round,
                    data: {
                        ...round.data,
                        nets,
                        finishAt: nets.length === 0 ? battle.tick + recovery : null,
                    },
                },
            });
        },
        canFinish(battle, _host, self) {
            const { finishAt } = self.state.round.data;

            return finishAt !== null && battle.tick >= finishAt;
        },
        onEnd(battle, _host, self, _action, end) {
            const { nets, activation } = self.state.round.data;

            for (const net of nets) {
                battle = projectiles.remove(battle, net, "EXPLICIT");
            }

            return paidCast.endActivation(battle, activation, end);
        },
    });
    const definition: skills.Definition<object, object, Ulpianus> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "AUTO",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            accepts: (battle, host) => input(battle, host.get(battle)!, skill) !== undefined,
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart(battle, host, self) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");

                return paidCast.start(battle, host, ref(self), cast, "INTERRUPTED");
            },
            onEnd: (battle, host, self) =>
                paidCast.cancel(
                    battle,
                    host,
                    ref(self),
                    cast,
                    (state) => state.round.data.activation,
                    "INTERRUPTED",
                ),
        },
    };

    return {
        skill: definition,
        action: {
            definitions: [normal, cast],
            select: (battle: State, self: Ulpianus) => ({
                state: battle,
                value: self.skill.activation ? [] : [normal.id],
            }),
        },
    };
}
