import { ref } from "../../../../../core/common/ref.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import type { Definition as SkillDefinition } from "../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { createPrepared, resetAttack } from "../../../../common/actions/attack.js";
import { behavior, type Round } from "../attack.js";
import { projectile, slot, timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Astgenne } from "./unit.js";

export function createS2(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    normal: { readonly id: string },
) {
    const attack = createPrepared<object, Round, Astgenne>({
        ...slot,
        id: "astgenne/s2",
        ...behavior<Astgenne, Round>({
            projectileId: "projectile_chr_halo_s2",
            ...projectile(parameters.chain),
            attackScale: 1,
            maxRoots: skill.maxRoots,
            waitForShots: true,
            timing,
        }),
    });

    const { id } = skill;
    const bonus = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        setTiles(skill.range),
    );
    const definition = {
        id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                battle = resetAttack(battle, host, attack);

                return host.get(battle)?.lifecycle === "ACTIVE" &&
                    ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? update(battle, host, bonus)
                    : battle;
            },
            onEnd(battle, host) {
                battle = resetAttack(battle, host, normal);
                const unit = host.get(battle);

                return unit?.lifecycle === "ACTIVE"
                    ? update(
                          battle,
                          host,
                          compose(
                              offense.removeAttackContribution(id),
                              setTiles(unit.definition.range.tiles),
                          ),
                      )
                    : battle;
            },
        },
    } satisfies SkillDefinition<object, object, Astgenne>;

    return { attack, skill: definition };
}
