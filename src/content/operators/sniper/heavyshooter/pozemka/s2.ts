import { ref } from "../../../../../core/common/ref.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import type * as skills from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { createPrepared, faceTarget, roundHit } from "../../../../common/actions/attack.js";
import * as paidCast from "../../../../common/actions/paid-cast.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { candidates, flight, strike, targets, type Shooter, type Shot } from "../attack.js";
import { timing, typewriterTiming, type Gunner } from "./attack.js";
import type { Skill } from "./parameters.js";
import { trigger } from "./summons/link.js";

type S2 = Extract<Skill, { type: "S2" }>;

interface Cast {
    readonly activation: skills.ActivationRef;
}

type CastSource =
    | { readonly trigger: "MANUAL"; readonly skill: S2; readonly arcY: number | null }
    | { readonly trigger: "CONTENT"; readonly skill: S2["token"] };

function program(source: CastSource) {
    const { skill: s } = source;
    const owner = source.trigger === "MANUAL";
    const arcY = owner ? source.arcY : null;
    const release = owner ? timing(48, 16) : typewriterTiming;
    const id = owner ? "projectile_chr_bgsnow_s2" : "projectile_chr_bgsnow_subbow_s2";
    const launch = singleTarget.create<Shooter, Shot>(
        { id, ...flight },
        (battle, host, target, shot) => {
            for (const attackType of ["NORMAL", "BUFF", "BUFF"] as const) {
                if (!canReceiveHp(battle, target)) {
                    break;
                }

                battle = strike(battle, host, target, shot, attackType, s.scale, arcY);
            }

            return battle;
        },
    );

    function range(unit: Gunner) {
        return owner ? fromTiles(source.skill.range, unit.occupancy.direction) : undefined;
    }

    const cast = createPrepared<object, Cast, Gunner>({
        id: owner ? "pozemka/punch-line" : "typewriter/punch-line",
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const unit = host.get(battle)!;
            const active = unit.skill.activation;
            if (active?.lifecycle !== "ACTIVE") {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    timing: release,
                    hitType: "PHYSICAL",
                    targets: targets(battle, unit, range(unit)),
                    data: { activation: ref(active) },
                },
            };
        },
        onStart(battle, host, self) {
            battle = faceTarget(battle, host, self);
            const unit = host.get(battle);

            return owner &&
                unit?.lifecycle === "ACTIVE" &&
                ref(self).get(battle)?.lifecycle === "ACTIVE" &&
                self.state.round.data.activation.get(battle)?.lifecycle === "ACTIVE"
                ? trigger(battle, unit)
                : battle;
        },
        output(battle, host, self) {
            const { round } = self.state;

            return launch(battle, host, round.targets[0], {
                power: resolveAttack(battle, host.get(battle)!),
                attackHit: roundHit(round),
            });
        },
        onEnd: (battle, _host, self, _action, end) =>
            paidCast.endActivation(battle, self.state.round.data.activation, end),
    });
    const skill: skills.Definition<object, object, Gunner> = {
        id: s.id,
        sp: s.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: source.trigger,
            startup: null,
            cost: s.cost,
            requirement: s.cost,
            ignoreRestrictions: [],
            accepts(battle, host) {
                const unit = host.get(battle)!;

                return candidates(battle, unit, range(unit)).some(() => true);
            },
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart(battle, host, active) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");

                return paidCast.start(battle, host, ref(active), cast, "INTERRUPTED");
            },
            onEnd(battle, host, active) {
                battle = paidCast.cancel(
                    battle,
                    host,
                    ref(active),
                    cast,
                    (state) => state.round.data.activation,
                    "INTERRUPTED",
                );
                const unit = host.get(battle);

                return unit?.lifecycle === "ACTIVE"
                    ? actions.clearCooldown(battle, ref(unit.action.actions.get("normal-attack")!))
                    : battle;
            },
        },
    };

    return { skill, definitions: [cast], active: [] };
}

export function createS2(s: S2, arcY: number | null) {
    return {
        operator: program({ trigger: "MANUAL", skill: s, arcY }),
        typewriter: program({ trigger: "CONTENT", skill: s.token }),
    };
}
