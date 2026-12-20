import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import * as effects from "../../../../core/effect/index.js";
import { Hooks } from "../../../../core/hook.js";
import * as offense from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { all, entered, ref, update, type Unit } from "../../../../core/unit/index.js";
import { create, roundHit } from "../../../common/actions/attack.js";
import { meleeOutput } from "../../../common/actions/melee.js";
import { blockerStrike, type Host } from "../../common/attack.js";
import { deal } from "../../common/elemental-damage.js";
import type { Parameters } from "./parameters.js";

export function firstStrike({ chargeTicks, maxBonus, firstBurn, burn }: Parameters) {
    const id = "scorching-vine/charge";
    const charge: effects.Definition<{ start: number }, Unit & offense.Offense> = {
        id,
        group: null,
        initialize: (battle) => ({ start: battle.tick }),
        onTick(battle, self) {
            const elapsed = battle.tick - self.state.start;
            if (elapsed % 3 !== 0 || elapsed - 3 >= chargeTicks) {
                return battle;
            }

            const multiplier = maxBonus * Math.min(1, elapsed / chargeTicks);

            return update(
                battle,
                self.ref.host,
                offense.setAttackContribution({
                    id,
                    group: null,
                    value: [modifier({ multiplier })],
                }),
            );
        },
        onDisable: (battle, self) =>
            update(battle, self.ref.host, offense.removeAttackContribution(id)),
    };
    const hooks = Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(battle, self) {
            if (offense.hasOffense(self)) {
                const host = ref(self);
                battle = effects.install(battle, host, charge, {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    durable: false,
                    resistable: false,
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });
    const hit = meleeOutput("ARTS");
    const attack = create<Host>({
        ...blockerStrike("normal-attack", "ARTS", {
            durationTicks: 40,
            releaseTicks: 22,
            maxScale: 1,
        }),
        output(battle, host, self, action, index) {
            const { round } = self.state;
            const primary = round.targets[0];
            const center = primary.get(battle)?.position;
            if (center === undefined || !canReceiveHp(battle, primary)) {
                return battle;
            }

            const first = effects
                .forHost(battle, host)
                .some((e) => e.definition === charge && e.lifecycle === "ACTIVE");
            battle = hit(battle, host, self, action, index);
            const source = host.get(battle);
            if (source?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const power = offense.resolveAttack(battle, source);
            battle = deal(battle, host, primary, "BURN", power * (first ? firstBurn : burn));

            const current = host.get(battle);
            if (!first || current?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const neighbours = all(battle)
                .filter(targeting.damage(current)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(center, [
                        { type: "BOX", offset: [0, 0], halfExtents: [1.5, 1.5] },
                    ]),
                )
                .map(ref)
                .filter((target) => target !== primary)
                .toArray();

            for (const target of neighbours) {
                const owner = host.get(battle);
                if (owner?.lifecycle !== "ACTIVE") {
                    return battle;
                }
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = damage.deal(
                    battle,
                    damage.createRequest({
                        source: host,
                        target,
                        attackType: "SPLASH",
                        attackHit: roundHit(round),
                        applyWay: "MELEE",
                        parameters: {
                            type: "ARTS",
                            attack: { power: offense.resolveAttack(battle, owner) },
                        },
                    }),
                ).state;
            }
            for (const target of neighbours) {
                const owner = host.get(battle);
                if (owner?.lifecycle !== "ACTIVE") {
                    break;
                }

                battle = deal(
                    battle,
                    host,
                    target,
                    "BURN",
                    offense.resolveAttack(battle, owner) * firstBurn,
                );
            }

            return battle;
        },
        afterOutput: (battle, host) =>
            effects.removeMatching(battle, host, (e) => e.definition === charge, "FIRST_ATTACK"),
    });

    return { attack, hooks };
}
