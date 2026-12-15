import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as rng from "../../../../../core/battle/rng.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { duration, install } from "../../../../../core/effect/index.js";
import { stun } from "../../../../../core/effects/abnormal/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { compose, update, type Unit } from "../../../../../core/unit/index.js";
import * as modifier from "../../../../../core/common/modifier.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import { artsHit, createNormal, type Snapshot } from "../attack.js";
import { createRemote, lockedTarget, removeRemotes, type RemoteDrones } from "../remote.js";
import { createNormalVolley, normalTiming } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Click } from "./unit.js";

type Synchronization = Extract<Parameters["skill"], { type: "S2" }>;

function hit(
    battle: BattleState,
    host: Ref<Click>,
    target: Ref<Unit & Vitality>,
    snapshot: Snapshot,
    skill: Synchronization,
) {
    const roll = rng.chance(battle, skill.stunChance);
    battle = roll.state;

    if (roll.value) {
        battle = install(battle, target, stun, {
            source: host,
            scopes: [],
            enabled: true,
            resistable: true,
            durable: false,
            expiration: duration(skill.stunTicks),
        }).state;
    }

    return artsHit(battle, host, target, snapshot);
}

const activeTiming = {
    ...normalTiming,
    durationTicks: 34,
    triggers: [{ type: "RELEASE", offsetTicks: 15 }],
} as const;

function reset(battle: BattleState, host: Ref<Click>, normal: ReturnType<typeof createModeAttack>) {
    const previous = host.get(battle)!.action.actions.get(normal)!;
    if (previous.execution !== null) {
        battle = actions.cancel(battle, ref(previous.execution), "INTERRUPTED");
    }

    const current = ref(previous).get(battle);

    return current === undefined ? battle : actions.clearCooldown(battle, ref(current));
}

function createModeAttack(parameters: Parameters, skill: Synchronization) {
    const normal = createNormalVolley<RemoteDrones<Click>>(parameters);
    const remote = createRemote<Click>(
        parameters,
        "projectile_chr_cammou_s2",
        ["projectile_chr_cammou_funnel_s2"],
        (battle, host, target, snapshot) => hit(battle, host, target, snapshot, skill),
        lockedTarget,
    );

    return createNormal<Click, RemoteDrones<Click>>(
        remote.initialize,
        (battle, unit, target, action, attackHit) =>
            (unit.skill.activation === null ? normal : remote.fire)(
                battle,
                unit,
                target,
                action,
                attackHit,
            ),
        (battle, host) =>
            host.get(battle)!.skill.activation !== null ? activeTiming : normalTiming,
    );
}

export function createS2(parameters: Parameters, skill: Synchronization) {
    const normal = createModeAttack(parameters, skill);
    const base = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle: BattleState) => ({ state: battle, value: {} }),
    };
    const activation = {
        trigger: "MANUAL" as const,
        startup: null,
        cost: skill.cost,
        requirement: skill.cost,
        ignoreRestrictions: [],
        initialize: () => ({
            state: {},
            duration: { type: "TIME" as const, durationTicks: skill.durationTicks },
        }),
    };
    const attack = offense.setAttackContribution({
        id: skill.id,
        group: null,
        value: [modifier.create({ multiplier: skill.attackBonus })],
    });
    const remove = offense.removeAttackContribution(skill.id);
    const definition: Definition<object, object, Click> = {
        ...base,
        activation: {
            ...activation,
            onStart(battle, host, active) {
                battle = update(battle, host, compose(attack, setTiles(skill.range)));

                return host.get(battle)?.lifecycle === "ACTIVE" &&
                    ref(active).get(battle)?.lifecycle === "ACTIVE"
                    ? reset(battle, host, normal)
                    : battle;
            },
            onEnd(battle, host, active) {
                const action = host.get(battle)?.action.actions.get(normal);
                if (action !== undefined) {
                    battle = removeRemotes(battle, action, ref(active));
                }

                const unit = host.get(battle);
                if (unit === undefined) {
                    return battle;
                }

                battle = update(
                    battle,
                    host,
                    compose(remove, setTiles(unit.definition.range.tiles)),
                );

                return host.get(battle) === undefined ? battle : reset(battle, host, normal);
            },
        },
    };

    return { action: normal, skill: definition };
}
