import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import type { Ref } from "../../../../core/common/ref.js";
import { isDue } from "../../../../core/common/timer.js";
import * as effects from "../../../../core/effect/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resetCooldown } from "../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import {
    canReceiveHp,
    living,
    type Vitality,
} from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import { create, createPrepared, faceTarget, roundHit } from "../../../common/actions/attack.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import { hatred, retainPrimary } from "../../../common/targeting.js";
import { selectBlocker } from "../../common/targeting.js";
import { witheredId, type Parameters } from "./parameters.js";
import { splash } from "./splash.js";
import type { CorruptedKnight } from "./unit.js";

type Bow = Extract<Parameters, { id: typeof witheredId }>;

type Targets = readonly Ref<Unit & Vitality>[];

const flight = { speedPerSecond: 10, lifetimeTicks: secondsToTicks(5) };
const arrow = singleTarget.create<
    CorruptedKnight,
    { readonly power: number; readonly attackHit: damage.AttackHit }
>({ ...flight, id: "projectile_enemy_dekght" }, (battle, host, target, shot) => {
    const source = host.get(battle);
    const power = source?.lifecycle === "ACTIVE" ? resolveAttack(battle, source) : shot.power;

    return damage.deal(
        battle,
        damage.createRequest({
            source: source?.lifecycle === "ACTIVE" ? host : null,
            killer: host,
            target,
            attackHit: shot.attackHit,
            applyWay: "RANGED",
            parameters: { type: "ARTS", attack: { power } },
        }),
    ).state;
});

function explosiveArrow({ delayTicks, bombScale }: Bow) {
    function bomb(archer: Ref<CorruptedKnight>): effects.Definition<object, Unit & Vitality> {
        return {
            id: "corrupted-knights/bomb",
            group: null,
            initialize: () => ({}),
            onTick(battle, self) {
                if (self.expiration.type !== "DURATION" || !isDue(self.expiration.remaining)) {
                    return battle;
                }

                const target = self.ref.host;
                battle = splash(battle, archer, target, "ARTS", bombScale, null);

                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = effects.remove(battle, ref(self), "EXPIRED");
                const source = archer.get(battle);
                if (!source || !living(source) || !canReceiveHp(battle, target)) {
                    return battle;
                }

                return damage.deal(
                    battle,
                    damage.createRequest({
                        source: archer,
                        target,
                        attackHit: null,
                        applyWay: "RANGED",
                        parameters: {
                            type: "ARTS",
                            attack: { power: resolveAttack(battle, source), multiplier: bombScale },
                        },
                    }),
                ).state;
            },
        };
    }

    return singleTarget.create<CorruptedKnight, object>(
        { ...flight, id: "projectile_enemy_dekght_s" },
        (battle, archer, target) =>
            effects.install(battle, target, bomb(archer), {
                source: archer,
                scopes: [],
                expiration: effects.duration(delayTicks),
                enabled: true,
                resistable: false,
                durable: false,
            }).state,
    );
}

function select(
    battle: BattleState,
    source: CorruptedKnight,
    radius: number,
    limit: 2 | 3,
): Targets {
    const candidates = all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(source.position, [{ type: "CIRCLE", offset: [0, 0], radius }]));

    return topK(candidates, limit, hatred(battle)).map(ref);
}

export function bow(p: Bow) {
    const launch = explosiveArrow(p);
    const common = {
        applyWay: "RANGED",
        hitType: "ARTS",
        onStart: faceTarget,
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 50,
            triggers: [{ type: "RELEASE", offsetTicks: 30 }],
            minScale: 0.1,
            maxScale: 1,
        },
    } as const;
    const attack = createPrepared<object, Targets, CorruptedKnight>({
        applyWay: common.applyWay,
        onStart: common.onStart,
        id: "normal-attack",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        initialize: (state) => ({ state, value: {} }),
        prepare(battle, host) {
            const source = host.get(battle)!;
            const selected = select(battle, source, p.rangeRadius, 2);
            const input =
                source.blockable.relation === null ? selected[0] : selectBlocker(battle, source)[0];
            if (input === undefined) {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    targets: [input],
                    data: retainPrimary(battle, selected, input),
                    hitType: common.hitType,
                    timing: common.timing,
                },
            };
        },
        output(battle, host, self) {
            const shot = {
                power: resolveAttack(battle, host.get(battle)!),
                attackHit: roundHit(self.state.round),
            };

            for (const target of self.state.round.data) {
                battle = arrow(battle, host, target, shot);
            }

            return battle;
        },
    });
    const skill = create<CorruptedKnight>({
        ...common,
        id: "TripleAttack",
        normalAttack: false,
        period: { type: "TIME_RATE", mode: "DELTA", ticks: p.cooldownTicks },
        select: (battle, host) => ({
            state: battle,
            value: select(battle, host.get(battle)!, p.rangeRadius, 3),
        }),
        output(battle, host, self) {
            for (const target of self.state.round.targets) {
                battle = launch(battle, host, target, {});
            }

            return battle;
        },
        onEnd: (battle, _host, _self, action) => resetCooldown(battle, action),
    });

    return { attack, skill };
}
