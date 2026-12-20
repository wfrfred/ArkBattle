import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { Vec2 } from "../../../../core/common/vector.js";
import * as effects from "../../../../core/effect/index.js";
import { palsying } from "../../../../core/effects/abnormal/index.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import { Hooks } from "../../../../core/hook.js";
import { secondsToTicks } from "../../../../core/tick.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { blockable } from "../../../../core/unit/capability/blocking/index.js";
import { hasSide } from "../../../../core/unit/capability/classification/index.js";
import { hasOffense, resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import { create as timed, reportStart } from "../../../common/actions/timed.js";
import { periodicPassive } from "../../common/periodic.js";
import type { Parameters } from "./parameters.js";

function strike(
    battle: BattleState,
    owner: Unit,
    { radius, scale }: Parameters["combat"] | Parameters["trample"],
) {
    if (!isPresent(owner) || !hasSide(owner) || !hasOffense(owner)) {
        return battle;
    }

    const source = ref(owner);
    const targets = all(battle)
        .filter(
            targeting.damage(owner, (restriction) => restriction === camouflageRestriction)(battle),
        )
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter((target) => Vec2.distanceSquared(owner.position, target.position) <= radius ** 2)
        .map(ref)
        .toArray();

    for (const target of targets) {
        const current = source.get(battle);
        if (current?.lifecycle !== "ACTIVE") {
            break;
        }
        if (canReceiveHp(battle, target)) {
            battle = damage.deal(
                battle,
                damage.createRequest({
                    source,
                    target,
                    attackHit: null,
                    applyWay: "NONE",
                    parameters: {
                        type: "PHYSICAL",
                        attack: { power: resolveAttack(battle, current), multiplier: scale },
                    },
                }),
            ).state;
        }
    }

    return battle;
}

export function trample(pulse: Parameters["trample"]) {
    return periodicPassive("ju-beast/trample", pulse.intervalTicks, (battle, owner) =>
        strike(battle, owner, pulse),
    );
}

export function combatAoe(combat: Parameters["combat"]) {
    const shockwave: effects.Definition<object, Unit> = {
        id: "ju-beast/shockwave",
        group: null,
        initialize: () => ({}),
        onEnd(battle, self, reason) {
            const owner = self.ref.host.get(battle);

            return reason === "EXPIRED" && owner?.lifecycle === "ACTIVE"
                ? strike(battle, owner, combat)
                : battle;
        },
    };

    return timed<object, object, object, "RELEASE">({
        id: "CombatAoe",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: combat.cooldownTicks },
        initialize: (state) => ({ state, value: {} }),
        scalePeriod: null,
        prepare: (state) => ({
            state,
            value: {
                round: {},
                timing: {
                    type: "FIXED",
                    durationTicks: 45,
                    triggers: [{ type: "RELEASE", offsetTicks: 18 }],
                },
            },
        }),
        onStart: reportStart,
        onTrigger(battle, host) {
            return effects.install(battle, host, shockwave, {
                source: host,
                scopes: [],
                expiration: { type: "DEADLINE", tick: battle.tick + secondsToTicks(0.5) },
                enabled: true,
                resistable: false,
                durable: false,
            }).state;
        },
    });
}

export function onBlock(combat: ReturnType<typeof combatAoe>) {
    return Hooks.empty().set(blockable.acquired, {
        id: "ju-beast/trigger-aoe",
        priority: 0,
        invoke(battle, { host }) {
            const owner = host.get(battle)!;
            if (actions.hasAction(owner)) {
                const skill = ref(owner.action.actions.get(combat)!);
                battle = effects.removeMatching(
                    battle,
                    host,
                    (effect) => effect.definition.id === palsying.id,
                    "TRIGGERED",
                );
                battle = actions.cancelForUnit(battle, ref(owner), "TRIGGERED");

                if (skill.get(battle) !== undefined) {
                    battle = actions.start(actions.clearCooldown(battle, skill), skill).state;
                }
            }

            return { state: battle, value: undefined };
        },
    });
}
