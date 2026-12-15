import { ref } from "../../../../../../core/common/ref.js";
import * as effects from "../../../../../../core/effect/index.js";
import { allows } from "../../../../../../core/restriction.js";
import { setTiles } from "../../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../../core/unit/index.js";
import * as attacks from "../../../../../common/actions/attack.js";
import * as startup from "../../../../../common/actions/startup.js";
import { normalMeleeSlot } from "../../../../common/attack.js";
import { erodingStrike, faceDeployment, select, timing } from "../attack.js";
import type { Parameters } from "../parameters.js";
import type { Clementia } from "../unit.js";
import { listener, createLauncher } from "./rocket.js";

export function createS3(skill: Extract<Parameters["skill"], { type: "S3" }>, normal: string) {
    const opening = startup.create("clementia/s3-startup", 6);
    const attack = attacks.create<Clementia>({
        ...normalMeleeSlot,
        id: "clementia/s3-attack",
        hitType: "PHYSICAL",
        timing: timing(13),
        select: select(skill.count),
        onStart: faceDeployment,
        output: erodingStrike(skill.scale, skill.erosion),
    });
    const { id, cost, sp } = skill;
    const aura = listener(skill.markTicks);
    const fire = createLauncher(skill);
    const definition: skills.Definition<object, object, Clementia> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            requirement: cost,
            cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "AMMO", amount: skill.ammo } }),
            operations: { STOP: (battle, _host, self) => skills.finish(battle, ref(self)) },
            onStart(battle, host, self) {
                battle = attacks.resetAttack(
                    update(battle, host, setTiles(skill.range)),
                    host,
                    attack,
                );

                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                return effects.install(battle, host, aura, {
                    source: host,
                    scopes: [ref(self)],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: true,
                }).state;
            },
            onTick(battle, host, self) {
                const source = host.get(battle)!;
                if (
                    self.duration.type !== "AMMO" ||
                    self.duration.remaining === 0 ||
                    !allows(battle, { self: source }, source.skill.activationRestrictions)
                ) {
                    return battle;
                }

                return fire(battle, source, ref(self));
            },
            onEnd: (battle, host) =>
                attacks.resetAttack(
                    update(battle, host, setTiles(host.get(battle)!.definition.range.tiles)),
                    host,
                    normal,
                ),
        },
    };

    return { opening, attack, skill: definition };
}
