import type { State as BattleState } from "../../../../core/battle/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { silenceableAction, suppressWhile } from "../../../../core/effects/abnormal/index.js";
import * as projectile from "../../../../core/projectile/index.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { ref, type Unit } from "../../../../core/unit/index.js";
import { create as createAttack, faceTarget, roundHit } from "../../../common/actions/attack.js";
import * as projectileEvent from "../../../common/projectiles/event.js";
import type { Host } from "../../common/attack.js";
import { selectRangedTarget } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import { lasso, type Link } from "./projectile.js";

const id = "fire";

type Fire = Parameters["fire"];

function delay(battle: BattleState, action: Ref<actions.Action>, ticks: number) {
    return actions.setCooldown(battle, action, {
        periodTicks: ticks,
        readyAtTick: battle.tick + ticks,
    });
}

function channel(
    fire: Fire,
    action: Ref<actions.Action>,
    cast: actions.ExecutionRef,
    shot: Ref<projectile.Projectile>,
) {
    const cd: effects.Definition<{ readonly start: number }, Unit> = {
        id: "festival-saxophonist/channel",
        group: null,
        initialize: (battle) => ({ start: battle.tick }),
        onEnable: (battle) => actions.clearCooldown(battle, action),
        onTick(battle, self) {
            const elapsed = battle.tick - self.state.start;

            return elapsed > 0 && elapsed % fire.intervalTicks === 0
                ? delay(battle, action, fire.resetTicks)
                : battle;
        },
        onDisable(battle, self) {
            return self.lifecycle === "ENDING"
                ? battle
                : effects.remove(battle, ref(self), "INTERRUPTED");
        },
        onEnd(battle) {
            if (cast.get(battle)?.lifecycle === "ACTIVE") {
                battle = actions.cancel(battle, cast, "CHANNEL_ENDED");
            }
            if (shot.get(battle)?.lifecycle === "ACTIVE") {
                battle = projectile.remove(battle, shot, "EXPLICIT");
            }

            return action.get(battle) === undefined
                ? battle
                : delay(battle, action, fire.resetTicks);
        },
    };

    return suppressWhile(cd, ["SILENCE", "STUN", "FROZEN", "LEVITATE"]);
}

export function createFire(fire: Fire, radius: number) {
    const definition = lasso(fire);
    const skill = createAttack<Host>({
        id,
        normalAttack: false,
        applyWay: "RANGED",
        hitType: "ARTS",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: fire.cooldownTicks },
        timing: {
            type: "FIXED",
            durationTicks: 5,
            triggers: [{ type: "RELEASE", offsetTicks: 5 }],
        },
        select(battle, host) {
            const self = host.get(battle);

            return {
                state: battle,
                value:
                    self === undefined
                        ? []
                        : selectRangedTarget(battle, self, radius, ["GROUND", "AIR"]),
            };
        },
        onStart: faceTarget,
        canFinish: () => false,
        output(battle, host, self, action) {
            const source = host.get(battle);
            const { round } = self.state;
            const target = round.targets[0];
            const receiver = target.get(battle);
            const cast = ref(self);
            if (!source || !receiver) {
                return actions.finish(battle, cast);
            }

            const state: Link = {
                source: host,
                target,
                cast,
                destination: receiver.position,
                nextHit: null,
                attackHit: roundHit(round),
            };
            const shot = projectile.initialize(battle, {
                definition,
                position: source.position,
                side: source.side.value,
                state,
            });
            battle = projectileEvent.launch(shot.state, shot.value, host);
            const installed = effects.install(
                battle,
                host,
                channel(fire, action, cast, ref(shot.value)),
                {
                    source: host,
                    scopes: [cast],
                    enabled: true,
                    resistable: false,
                    durable: false,
                    expiration: { type: "DEADLINE", tick: battle.tick + fire.durationTicks },
                },
            );
            battle = installed.state;

            if (installed.value?.get(battle)?.lifecycle !== "ACTIVE") {
                battle = actions.cancel(battle, cast, "CHANNEL_UNAVAILABLE");

                return projectile.remove(battle, ref(shot.value), "EXPLICIT");
            }

            return battle;
        },
        onEnd: (battle, _host, _self, action) => actions.resetCooldown(battle, action),
    });

    return silenceableAction(skill, "BLOCK_START_AND_INTERRUPT");
}
