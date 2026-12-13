import type { State } from "../../../../../core/battle/index.js";
import {
    deal,
    createRequest,
    type AttackHit,
} from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { install } from "../../../../../core/effect/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { compose, update } from "../../../../../core/unit/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import * as range from "../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { create, roundHit, resetAttack, faceTarget } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import * as single from "../../../../common/projectiles/single-target.js";
import { melee } from "../../../../common/targeting.js";
import { createNormal } from "./attack.js";
import { createTactics, extended } from "./talent.js";
import type { Parameters } from "./parameters.js";
import type { Bellone } from "./unit.js";

interface Shot {
    readonly power: number;
    readonly hit: AttackHit;
}

export function createS2(
    talent: Parameters["tactics"],
    skill: Extract<Parameters["skill"], { type: "S2" }>,
) {
    const normal = createNormal(talent);
    const begin = startup.create("bellone/s2-begin", 5);
    const apply = createTactics(talent);
    const launch = single.create<Bellone, Shot>(
        { id: "projectile_chr_demetr_s2", speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
        (battle, source, target, snapshot) => {
            battle = apply(battle, source, target);

            if (!canReceiveHp(battle, target)) {
                return battle;
            }

            const unit = source.get(battle);
            const power = unit === undefined ? snapshot.power : resolveAttack(battle, unit);

            return deal(
                battle,
                createRequest({
                    source: unit === undefined ? null : source,
                    killer: source,
                    target,
                    attackHit: snapshot.hit,
                    applyWay: "RANGED",
                    parameters: { type: "PHYSICAL", attack: { power, multiplier: skill.scale } },
                }),
            ).state;
        },
    );
    const attack = create<Bellone>({
        id: "bellone/volley",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "RANGED",
        hitType: "PHYSICAL",
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 24,
            triggers: [{ type: "RELEASE", offsetTicks: 10 }],
            minScale: 0.1,
            maxScale: null,
        },
        onStart: faceTarget,
        select: (state, host) => {
            const unit = host.get(state)!;

            return { state, value: melee(state, unit, range.resolveRange(unit), skill.targets) };
        },
        output(battle, host, self) {
            for (const target of self.state.round.targets) {
                const source = host.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                battle = launch(battle, host, target, {
                    power: resolveAttack(battle, source),
                    hit: roundHit(self.state.round),
                });
            }

            return battle;
        },
    });
    const id = "bellone/volley";
    const boost = compose(
        actions.setSpeedContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.speed })],
        }),
        range.setTiles(skill.range),
    );
    const definition: Definition<object, object, Bellone> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: begin.id,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                battle = update(battle, host, boost);
                battle = install(battle, host, extended, {
                    source: host,
                    scopes: [ref(self)],
                    enabled: true,
                    durable: true,
                    resistable: false,
                    expiration: { type: "INFINITE" },
                }).state;

                return ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, attack)
                    : battle;
            },
            onEnd(battle, host) {
                const unit = host.get(battle)!;
                battle = update(
                    battle,
                    host,
                    compose(
                        actions.removeSpeedContribution(id),
                        range.setTiles(unit.definition.range.tiles),
                    ),
                );

                return resetAttack(battle, host, normal);
            },
        },
    };

    return {
        skill: definition,
        action: {
            definitions: [normal, begin, attack],
            select: (state: State, unit: Bellone) => ({
                state,
                value: [unit.skill.activation?.lifecycle === "ACTIVE" ? attack.id : normal.id],
            }),
        },
    };
}
