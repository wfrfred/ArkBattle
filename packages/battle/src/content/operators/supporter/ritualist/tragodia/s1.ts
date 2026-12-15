import * as ep from "../../../../../core/battle/resource/ep/damage/index.js";
import * as effects from "../../../../../core/effect/index.js";
import { bind } from "../../../../../core/effects/abnormal/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { resolveAttackPeriod } from "../../../../../core/unit/capability/action/index.js";
import {
    hasElemental,
    type Elemental,
} from "../../../../../core/unit/capability/elemental/index.js";
import { ref, removeHook, setHook, update, type Unit } from "../../../../../core/unit/index.js";
import { faceTarget, roundHit } from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { sample } from "../../../../common/actions/timeline.js";
import { normalBehavior, strike } from "../attack.js";
import { preferred, timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import { attachment } from "./talent.js";
import type { Tragodia } from "./unit.js";

function restraint(scale: number) {
    const root: effects.Definition<object, Unit & Elemental> = {
        id: "tragodia/restraint",
        group: { id: "tragodia/restraint", type: "DEFAULT", priority: scale },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                setHook(ep.receiving, {
                    id: `@effect/${self.id}/restraint`,
                    priority: 0,
                    invoke(state, { basis }, pending) {
                        return {
                            state,
                            value:
                                pending.type === "NORMAL" && basis.type === "NEURAL"
                                    ? { ...pending, amount: pending.amount * scale }
                                    : pending,
                        };
                    },
                }),
            ),
        onDisable: (battle, self) =>
            update(battle, self.ref.host, removeHook(ep.receiving, `@effect/${self.id}/restraint`)),
    };

    return effects.composeEffect(root, [bind]);
}

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    pulse: Parameters["pulse"],
) {
    const attach = attachment(pulse);
    const bindHit = restraint(skill.amplification);
    const normal = timing(15);

    return replacement.create<object, object, Tragodia>({
        id: "normal-attack",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        initialize: (state) => ({ state, value: {} }),
        skill,
        normal: normalBehavior(normal, attach),
        enhanced: {
            prepare(battle, host) {
                const source = host.get(battle)!;
                // Only the first release follows the animation. The second delay is fixed.
                const first = sample(normal, resolveAttackPeriod(source), 0);
                const offsetTicks = Math.ceil(first.schedule![0].atTick);
                const second = offsetTicks + secondsToTicks(0.4);

                return {
                    state: battle,
                    value: {
                        targets: preferred(battle, source),
                        timing: {
                            type: "FIXED",
                            durationTicks: Math.max(Math.ceil(first.budgetTicks), second),
                            triggers: [
                                { type: "RELEASE", offsetTicks },
                                { type: "OUTPUT", offsetTicks: second },
                            ],
                        },
                        data: {},
                        hitType: "ARTS",
                    },
                };
            },
            onStart: faceTarget,
            hasTarget: (battle, source) => preferred(battle, source).length > 0,
            onRelease: replacement.refundSingleTargetOnLoss(skill.cost),
            output(battle, host, { state: { round } }) {
                const target = round.targets[0];
                const unit = target.get(battle);
                if (unit?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                const initial = {
                    source: host,
                    scopes: [],
                    expiration: effects.duration(skill.bindTicks),
                    resistable: false,
                    durable: false,
                    enabled: true,
                };
                battle = hasElemental(unit)
                    ? effects.install(battle, ref(unit), bindHit, initial).state
                    : effects.install(battle, target, bind, initial).state;

                return strike(
                    attach(battle, host, target),
                    host,
                    target,
                    roundHit(round),
                    skill.scale,
                );
            },
        },
    });
}
