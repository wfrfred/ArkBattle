import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { install } from "../../../../../core/effect/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { blocker } from "../../../../../core/unit/capability/blocking/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { create, faceTarget, resetAttack } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { heal, lowestHp, wounded } from "../healing.js";
import { healingTiming, resumeAttack } from "./attack.js";
import { boostFarm, type createFarm } from "./farm.js";
import type { Parameters } from "./parameters.js";
import type { Shu } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

export function createS2(skill: Skill, normal: string, farm: ReturnType<typeof createFarm>) {
    const { id, cost } = skill;
    const opening = startup.create("shu/s2-startup", 8);
    const boost = boostFarm(farm, skill.farmScale);
    const attack = create<Shu>({
        id: "shu/s2-heal",
        normalAttack: true,
        applyWay: "NONE",
        hitType: null,
        period: { type: "ATTACK_SPEED" },
        timing: healingTiming,
        select: (battle, host) => ({
            state: battle,
            value: lowestHp(battle, wounded(battle, host.get(battle)!, skill.range), skill.targets),
        }),
        onStart: faceTarget,
        output: (battle, host, self) => heal(battle, host, self, self.state.round.targets, 1),
    });
    const begin = compose(
        setTiles(skill.range),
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
        blocker.setCapacityContribution({
            id,
            group: null,
            value: [{ type: "ADD", value: skill.block }],
        }),
    );
    const end = compose(
        offense.removeAttackContribution(id),
        actions.removeIntervalContribution(id),
        blocker.removeCapacityContribution(id),
    );

    const definition: Definition<object, object, Shu> = {
        id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                const active = ref(self);
                battle = resetAttack(battle, host, attack);

                if (active.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = update(battle, host, begin);

                if (active.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = boost.enableNormal(battle, host, false);

                return install(battle, host, boost.boosted, {
                    source: host,
                    scopes: [active],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;
            },
            onEnd(battle, host) {
                battle = update(
                    battle,
                    host,
                    compose(end, setTiles(host.get(battle)!.definition.range.tiles)),
                );
                battle = boost.enableNormal(battle, host, true);

                return resumeAttack(battle, host, normal, 8);
            },
        },
    };

    return { opening, attack, skill: definition };
}
