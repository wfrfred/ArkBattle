import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { install } from "../../../../../core/effect/index.js";
import { dodge } from "../../../../../core/effects/protection/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { create, faceTarget, resetAttack, roundHit } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { hatred, melee } from "../../../../common/targeting.js";
import { closeMode, shot, timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Jessica } from "./unit.js";

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>, normal: string) {
    const { id, sp, cost, range, durationTicks } = skill;
    const opening = startup.create("jessica-the-liberated/s2-startup", 5);
    const launch = shot("projectile_chr_jesca2_s2");
    const attack = create<Jessica>({
        id: "jessica-the-liberated/s2-attack",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        hitType: "PHYSICAL",
        timing: timing(11, 1),
        select(battle, host) {
            const source = host.get(battle)!;
            const area = fromTiles(range, source.occupancy.direction);

            return {
                state: battle,
                value: melee(battle, source, area, 1, hatred(battle), ["GROUND", "AIR"]),
            };
        },
        onStart: faceTarget,
        output: (battle, host, self) =>
            launch(battle, host, self.state.round.targets[0], {
                power: offense.resolveAttack(battle, host.get(battle)!),
                attackHit: roundHit(self.state.round),
            }),
    });
    const evasion = dodge(skill.dodgeChance, ["PHYSICAL", "ARTS"]);
    const start = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        actions.setIntervalContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.intervalTicks })],
        }),
        setTiles(range),
    );
    const end = compose(
        offense.removeAttackContribution(id),
        actions.removeIntervalContribution(id),
    );
    const definition: Definition<object, object, Jessica> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart(battle, host, self) {
                battle = resetAttack(update(battle, host, start), host, attack);

                return install(battle, host, evasion, {
                    source: host,
                    scopes: [ref(self)],
                    enabled: true,
                    durable: false,
                    resistable: false,
                    expiration: { type: "INFINITE" },
                }).state;
            },
            onEnd(battle, host) {
                const reset = setTiles(host.get(battle)!.definition.range.tiles);

                return closeMode(update(battle, host, compose(end, reset)), host, normal, 5);
            },
        },
    };

    return { attack, opening, skill: definition, bonus: null };
}
