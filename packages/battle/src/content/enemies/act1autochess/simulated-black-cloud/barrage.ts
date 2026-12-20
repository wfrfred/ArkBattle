import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as rng from "../../../../core/battle/rng.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { silenceableAction } from "../../../../core/effects/abnormal/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resetCooldown } from "../../../../core/unit/capability/action/index.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import { resolveAttack, type Offense } from "../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../core/unit/capability/skill/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import { createRelease, roundHit, type AttackTiming } from "../../../common/actions/attack.js";
import { reportStart } from "../../../common/actions/timed.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import type { Parameters } from "./parameters.js";

type Host = Sided & Offense & skills.SkillCapability;

function candidates(battle: BattleState, source: Unit & Host) {
    return all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]));
}

function timing(extra: number): AttackTiming {
    const release = { type: "RELEASE", offsetTicks: 28 } as const;
    const shot = (index: number) => ({ type: "OUTPUT" as const, offsetTicks: 28 + 9 * index });

    return {
        type: "SCALED",
        beginTicks: 0,
        durationTicks: 60,
        minScale: 0.1,
        maxScale: 1,
        triggers:
            extra === 0
                ? [release]
                : [release, shot(1), ...Array.from({ length: extra - 1 }, (_, i) => shot(i + 2))],
    };
}

export function createBarrage({ fireCooldown, scale }: Parameters) {
    const launch = singleTarget.create<Unit & Host, { power: number; attackHit: damage.AttackHit }>(
        {
            id: "projectile_enemy_acfort_skill",
            speedPerSecond: 10,
            lifetimeTicks: secondsToTicks(10),
        },
        (battle, host, target, shot) => {
            const source = host.get(battle);

            return damage.deal(
                battle,
                damage.createRequest({
                    source: source === undefined ? null : host,
                    killer: host,
                    target,
                    attackHit: shot.attackHit,
                    applyWay: "RANGED",
                    parameters: {
                        type: "PHYSICAL",
                        attack: {
                            power:
                                source === undefined ? shot.power : resolveAttack(battle, source),
                            multiplier: scale,
                        },
                    },
                }),
            ).state;
        },
    );
    const fire = createRelease<object, object, Host>({
        id: "FireWeapon",
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: fireCooldown },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const source = host.get(battle)!;
            if (
                !skills.hasSp(source) ||
                source.skill.sp.value < 1 ||
                !candidates(battle, source).some(() => true)
            ) {
                return { state: battle, value: null };
            }

            const paid = skills.pay(battle, host, 1);
            const remaining = host.get(paid.state)?.skill.sp?.value;
            if (paid.value.type !== "APPLIED" || remaining === undefined) {
                return { state: paid.state, value: null };
            }

            return {
                state: skills.modify(paid.state, host, -remaining, true).state,
                value: { data: {}, timing: timing(remaining), hitType: "PHYSICAL" },
            };
        },
        onStart: reportStart,
        output(battle, host, self) {
            const source = host.get(battle)!;
            const selected = rng.sample(battle, candidates(battle, source), 1);
            const target = selected.value[0];

            return target === undefined
                ? selected.state
                : launch(selected.state, host, ref(target), {
                      power: resolveAttack(battle, source),
                      attackHit: roundHit(self.state.round),
                  });
        },
        onEnd: (battle, _host, _self, action) => resetCooldown(battle, action),
    });

    return silenceableAction(fire, "BLOCK_START");
}
