import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { sort, topK } from "../../../../core/common/collection/order.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resetCooldown } from "../../../../core/unit/capability/action/index.js";
import { resolveAttack, type Offense } from "../../../../core/unit/capability/offense/index.js";
import {
    canReceiveHp,
    resolveDefense,
    type Vitality,
} from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import {
    create,
    faceTarget,
    roundHit,
    type AttackDefinition,
} from "../../../common/actions/attack.js";
import { hatred } from "../../../common/targeting.js";
import { deal as injure } from "../../common/elemental-damage.js";
import type { Skill } from "./parameters.js";
import type { Quintus } from "./unit.js";

export function targets(battle: BattleState, source: Quintus) {
    return all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]));
}

type Target = Unit & Vitality;

const impact = { hitType: "PHYSICAL", applyWay: "RANGED" } as const;
const tidewater = { hitType: "ARTS", applyWay: "MELEE" } as const;

function strike(
    battle: BattleState,
    source: Ref<Unit & Offense>,
    target: Ref<Target>,
    attackHit: damage.AttackHit,
    { hitType, applyWay }: typeof impact | typeof tidewater,
    multiplier: number,
    epRatio: number,
) {
    const owner = source.get(battle);
    if (owner?.lifecycle !== "ACTIVE" || !canReceiveHp(battle, target)) {
        return battle;
    }

    const power = resolveAttack(battle, owner);
    battle = damage.deal(
        battle,
        damage.createRequest({
            source,
            target,
            attackHit,
            applyWay,
            parameters: { type: hitType, attack: { power, multiplier } },
        }),
    ).state;
    const current = source.get(battle);

    return epRatio > 0 && current?.lifecycle === "ACTIVE"
        ? injure(battle, source, target, "NEURAL", resolveAttack(battle, current) * epRatio)
        : battle;
}

function delayed(
    id: string,
    ticks: number,
    multiplier: number,
    epRatio: number,
): AttackDefinition<Quintus>["output"] {
    return (battle, host, self) => {
        const { round } = self.state;
        const hit = roundHit(round);
        const mark: effects.Definition<object, Target> = {
            id,
            group: null,
            initialize: () => ({}),
            onEnd: (state, effect, reason) =>
                reason === "EXPIRED"
                    ? strike(state, host, effect.ref.host, hit, impact, multiplier, epRatio)
                    : state,
        };

        for (const target of round.targets) {
            if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                break;
            }
            if (canReceiveHp(battle, target)) {
                battle = effects.install(battle, target, mark, {
                    source: host,
                    scopes: [host],
                    expiration: { type: "DEADLINE", tick: battle.tick + ticks },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;
            }
        }

        return battle;
    };
}

function byDefense(count: number, lateTaunt: boolean): AttackDefinition<Quintus>["select"] {
    return (battle, host) => {
        const candidates = targets(battle, host.get(battle)!);
        const ranked = topK(
            candidates,
            lateTaunt ? 128 : count,
            (a, b) => resolveDefense(battle, b) - resolveDefense(battle, a) || a.ref.id - b.ref.id,
        );
        const selected = lateTaunt ? topK(ranked, count, targeting.taunt(battle)) : ranked;

        return { state: battle, value: selected.map(ref) };
    };
}

function timing(durationTicks: number, offsetTicks: number) {
    return {
        type: "SCALED",
        beginTicks: 0,
        durationTicks,
        minScale: 0.1,
        maxScale: 1,
        triggers: [{ type: "RELEASE", offsetTicks }],
    } as const;
}

export function createNormal(epRatio: number) {
    return create<Quintus>({
        id: "normal-attack",
        normalAttack: true,
        ...impact,
        period: { type: "ATTACK_SPEED" },
        timing: timing(50, 11),
        onStart: faceTarget,
        select: byDefense(2, true),
        output: delayed("quintus/attack", secondsToTicks(0.4), 1, epRatio),
    });
}

export function createRockfall(skill: Extract<Skill, { kind: "Rockfall" }>) {
    return create<Quintus>({
        id: skill.id,
        normalAttack: false,
        ...impact,
        period: { type: "TIME_RATE", mode: "DELTA", ticks: skill.cooldownTicks },
        timing: timing(90, 28),
        onStart: faceTarget,
        select: byDefense(skill.count, false),
        output: delayed("quintus/rockfall", secondsToTicks(1), skill.multiplier, 0),
        onEnd: (battle, _host, _self, action) => resetCooldown(battle, action),
    });
}

export function createTidewater(skill: Extract<Skill, { kind: "Tidewater" }>) {
    return create<Quintus>({
        id: skill.id,
        normalAttack: false,
        ...tidewater,
        period: { type: "TIME_RATE", mode: "DELTA", ticks: skill.cooldownTicks },
        timing: timing(50, 10),
        onStart: faceTarget,
        select: (battle, host) => ({
            state: battle,
            value: sort(targets(battle, host.get(battle)!), hatred(battle)).map(ref),
        }),
        output(battle, host, self) {
            const { round } = self.state;

            for (const target of round.targets) {
                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                battle = strike(
                    battle,
                    host,
                    target,
                    roundHit(round),
                    tidewater,
                    skill.multiplier,
                    skill.epRatio,
                );
            }

            return battle;
        },
        onEnd: (battle, _host, _self, action) => resetCooldown(battle, action),
    });
}
