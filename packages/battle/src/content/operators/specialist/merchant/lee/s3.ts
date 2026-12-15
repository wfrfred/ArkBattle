import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as decrease from "../../../../../core/battle/resource/hp/decrease.js";
import { chance } from "../../../../../core/battle/rng.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { TICKS_PER_SECOND } from "../../../../../core/tick.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { resolveRange, setTiles } from "../../../../../core/unit/capability/range/index.js";
import { push, shiftable } from "../../../../../core/unit/capability/shifting/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import * as targetable from "../../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { all, compose, removeHook, setHook, update } from "../../../../../core/unit/index.js";
import { create, faceTarget, resetAttack, roundHit } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { melee } from "../../../../common/targeting.js";
import { createNormal } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Lee } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S3" }>;

const launch = singleTarget.create<Lee, { power: number; hit: damage.AttackHit }>(
    {
        id: "projectile_chr_lmlee_s3",
        warmupTicks: 0.15 * TICKS_PER_SECOND,
        flightTicks: 0.15 * TICKS_PER_SECOND,
    },
    (battle, host, target, snapshot) => {
        const source = host.get(battle);
        const power = source === undefined ? snapshot.power : offense.resolveAttack(battle, source);

        return damage.deal(
            battle,
            damage.createRequest({
                source: source === undefined ? null : host,
                killer: host,
                target,
                attackHit: snapshot.hit,
                applyWay: "RANGED",
                parameters: { type: "PHYSICAL", attack: { power } },
            }),
        ).state;
    },
);

function createAttack(force: number) {
    return create<Lee>({
        id: "lee/s3-attack",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "RANGED",
        hitType: "PHYSICAL",
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 30,
            minScale: 0.1,
            maxScale: null,
            triggers: [{ type: "RELEASE", offsetTicks: 1 }],
        },
        select(battle, host) {
            const source = host.get(battle)!;

            return { state: battle, value: melee(battle, source, resolveRange(source), 1) };
        },
        onStart: faceTarget,
        onRelease(battle, host, self) {
            const source = host.get(battle)!;
            const targets = all(battle)
                .filter(targeting.damage(source)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND"]))
                .filter(targeting.inRange(source.position, resolveRange(source)))
                .filter(shiftable.hasShiftable)
                .filter((target) => ref(target) !== self.state.round.targets[0])
                .map(ref)
                .toArray();
            const execution = ref(self);

            for (const target of targets) {
                const current = host.get(battle);
                if (
                    current?.lifecycle !== "ACTIVE" ||
                    execution.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                const unit = target.get(battle);
                if (unit?.lifecycle !== "ACTIVE") {
                    continue;
                }

                battle = push(battle, host, target, {
                    forceLevel: force,
                    direction: Vec2.sub(unit.position, current.position),
                }).state;
            }

            return battle;
        },
        output: (battle, host, self) =>
            launch(battle, host, self.state.round.targets[0], {
                power: offense.resolveAttack(battle, host.get(battle)!),
                hit: roundHit(self.state.round),
            }),
    });
}

function evade(skill: Skill): decrease.ReceivingHook {
    const area = fromTiles(skill.range, "RIGHT");

    return {
        id: "lee/s3-evade",
        priority: 0,
        invoke(battle, context, pending) {
            if (
                context.type !== "DAMAGE" ||
                context.request.nature === "LOSS" ||
                pending.type === "CANCELLED" ||
                (context.basis.type !== "PHYSICAL" && context.basis.type !== "ARTS")
            ) {
                return { state: battle, value: pending };
            }

            const source = context.request.source?.get(battle);
            const target = context.request.target.get(battle)!;
            if (source !== undefined && targeting.inRange(target.position, area)(source)) {
                return { state: battle, value: pending };
            }

            const roll = chance(battle, skill.dodge);

            return {
                state: roll.state,
                value: roll.value ? decrease.cancel(pending, "MISS", context.forbidden) : pending,
            };
        },
    };
}

export function createS3(skill: Skill, range: Parameters["range"]) {
    const { id, cost, sp } = skill;
    const normal = createNormal();
    const begin = startup.create("lee/s3-begin", 10);
    const attack = createAttack(skill.force);
    const dodge = evade(skill);
    const apply = compose(
        setTiles(skill.range),
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        vitality.setContribution("defense", {
            id,
            group: null,
            value: [modifier({ multiplier: skill.defense })],
        }),
        targetable.setTauntContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.taunt })],
        }),
        setHook(decrease.receiving, dodge),
    );
    const clear = compose(
        setTiles(range),
        offense.removeAttackContribution(id),
        vitality.removeContribution("defense", id),
        targetable.removeTauntContribution(id),
        removeHook(decrease.receiving, dodge.id),
    );
    const definition: Definition<object, object, Lee> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "AUTO",
            startup: begin.id,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart: (battle, host) => resetAttack(update(battle, host, apply), host, attack),
            onEnd: (battle, host) => resetAttack(update(battle, host, clear), host, normal),
        },
    };

    return {
        skill: definition,
        action: {
            definitions: [normal, begin, attack],
            select: (battle: BattleState, self: Lee) => ({
                state: battle,
                value: [self.skill.activation?.lifecycle === "ACTIVE" ? attack.id : normal.id],
            }),
        },
    };
}
