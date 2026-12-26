import { sort } from "../../../../../core/common/collection/order.js";
import { ref } from "../../../../../core/common/ref.js";
import { duration, install } from "../../../../../core/effect/index.js";
import {
    applyColdForEnemy,
    frozenForEnemy,
    frozenImmunity,
    hasImmunity,
    isCold,
} from "../../../../../core/effects/abnormal/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import {
    createPrepared,
    faceTarget,
    resetAttack,
    roundHit,
} from "../../../../common/actions/attack.js";
import * as paidCast from "../../../../common/actions/paid-cast.js";
import { hatred } from "../../../../common/targeting.js";
import { directAttack, candidates, type Attachment } from "../attack.js";
import type { Parameters } from "./parameters.js";
import type { Gnosis } from "./unit.js";

interface Cast {
    readonly charged: boolean;
    readonly activation: skills.ActivationRef;
}

function burst(ticks: number, charged: boolean): Attachment {
    return (battle, source, target) => {
        if (!charged || hasImmunity(battle, target, frozenImmunity) || isCold(battle, target)) {
            return applyColdForEnemy(battle, target, source, ticks);
        }

        return install(battle, target, frozenForEnemy, {
            source,
            scopes: [],
            expiration: duration(ticks),
            enabled: true,
            durable: false,
            resistable: true,
        }).state;
    };
}

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>) {
    const cold = directAttack(skill.scale, burst(skill.coldTicks, false));
    const freeze = directAttack(skill.scale, burst(skill.coldTicks, true));
    const cast = createPrepared<object, Cast, Gnosis>({
        id: "gnosis/zero-point-burst",
        normalAttack: false,
        applyWay: "MELEE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (state) => ({ state, value: {} }),
        prepare(battle, host) {
            const owner = host.get(battle)!;
            const active = owner.skill.activation;
            if (active?.lifecycle !== "ACTIVE" || !("charged" in active.state)) {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    targets: sort(candidates(battle, owner), hatred(battle)).map(ref),
                    data: { activation: ref(active), charged: active.state.charged === true },
                    hitType: "ARTS",
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: 35,
                        minScale: 0.1,
                        maxScale: null,
                        triggers: [{ type: "RELEASE", offsetTicks: 13 }],
                    },
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const { round } = self.state;
            const strike = round.data.charged ? freeze : cold;

            return strike(battle, host, ref(self), round.targets, roundHit(round));
        },
        onEnd: (battle, _host, self, _action, end) =>
            paidCast.endActivation(battle, self.state.round.data.activation, end),
    });
    const definition: skills.Definition<object, { readonly charged: boolean }, Gnosis> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            ignoreRestrictions: [],
            accepts: (battle, host) => candidates(battle, host.get(battle)!).some(() => true),
            initialize: (battle, host, self) => ({
                state: {
                    charged: self.sp!.value >= 2 * skills.resolveSpCost(battle, host.get(battle)!),
                },
                duration: { type: "INFINITE" },
            }),
            onStart(battle, host, active) {
                const activation = ref(active);
                battle = skills.modify(
                    battle,
                    host,
                    -host.get(battle)!.skill.sp!.value,
                    true,
                ).state;

                if (activation.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = skills.resetRecovery(battle, host);
                battle = resetAttack(battle, host, "normal-attack");

                return paidCast.start(battle, host, activation, cast, "INTERRUPTED");
            },
            onEnd: (battle, host, active) =>
                paidCast.cancel(
                    battle,
                    host,
                    ref(active),
                    cast,
                    (state) => state.round.data.activation,
                    "SKILL_ENDED",
                ),
        },
    };

    return { cast, skill: definition };
}
