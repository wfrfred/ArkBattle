import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { inRange } from "../../../../core/battle/targeting/index.js";
import { install } from "../../../../core/effect/index.js";
import { barrier, unbalanceImmunity } from "../../../../core/effects/protection/index.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { ref } from "../../../../core/unit/index.js";
import { create, roundHit } from "../../../common/actions/attack.js";
import { spellTargets } from "./action.js";
import type { Parameters } from "./parameters.js";
import type { Free } from "./unit.js";

export function shieldTargets(battle: BattleState, source: Free, radius: number) {
    return spellTargets(battle, source).filter(
        inRange(source.position, [{ type: "CIRCLE", offset: [0, 0], radius }]),
    );
}

export function createShield({
    id,
    durationTicks,
    cooldownTicks,
    multiplier,
    capacity,
    radius,
}: Parameters["shield"]) {
    const layer = barrier(capacity, true, 0, ["PHYSICAL", "ARTS"]);

    return create<Free>({
        id,
        normalAttack: false,
        hitType: "ARTS",
        applyWay: "MELEE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
        timing: {
            type: "FIXED",
            durationTicks,
            triggers: [{ type: "RELEASE", offsetTicks: durationTicks - 20 + 11 }],
        },
        select(battle, host) {
            const trigger = shieldTargets(battle, host.get(battle)!, radius).find(() => true);

            return { state: battle, value: trigger ? [ref(trigger)] : [] };
        },
        onStart(battle, host, self) {
            const cast = ref(self);
            const last: typeof layer = {
                ...layer,
                onEnd(state, effect, reason) {
                    state = layer.onEnd?.(state, effect, reason) ?? state;

                    return reason === "DEPLETED" && cast.get(state)?.lifecycle === "ACTIVE"
                        ? actions.cancel(state, cast, "SHIELD_BROKEN")
                        : state;
                },
            };

            const initial = {
                source: host,
                scopes: [cast],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: false,
            } as const;
            battle = install(battle, host, unbalanceImmunity, initial).state;

            for (const definition of [layer, layer, last]) {
                if (cast.get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                battle = install(battle, host, definition, initial).state;
            }

            return battle;
        },
        output(battle, host, self) {
            const targets = shieldTargets(battle, host.get(battle)!, radius).map(ref).toArray();
            const attackHit = roundHit(self.state.round);

            for (const target of targets) {
                const source = host.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = damage.deal(
                    battle,
                    damage.createRequest({
                        source: host,
                        target,
                        attackHit,
                        attackType: "SPLASH",
                        applyWay: "MELEE",
                        parameters: {
                            type: "ARTS",
                            attack: { power: resolveAttack(battle, source), multiplier },
                        },
                    }),
                ).state;
            }

            return battle;
        },
        onEnd(battle, host, _self, action) {
            battle = actions.resetCooldown(battle, action);

            return actions.resetCooldown(
                battle,
                ref(host.get(battle)!.action.actions.get("normal-attack")!),
            );
        },
    });
}
