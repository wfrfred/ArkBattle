import { emitContentEvent, type State } from "../../../../../../core/battle/index.js";
import * as rng from "../../../../../../core/battle/rng.js";
import { create as modifier } from "../../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import * as effects from "../../../../../../core/effect/index.js";
import {
    blockFree,
    frozenAnti,
    frozenImmunity,
    stunAnti,
    stunImmunity,
} from "../../../../../../core/effects/abnormal/index.js";
import { untargetable } from "../../../../../../core/effects/visibility.js";
import { healFree, invincible, undead } from "../../../../../../core/effects/protection/index.js";
import { compose, removeHook, setHook, update } from "../../../../../../core/unit/index.js";
import * as actions from "../../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import { lossCommitted } from "../../../../../../core/unit/capability/vitality/index.js";
import { createPrepared } from "../../../../../common/actions/attack.js";
import * as startup from "../../../../../common/actions/startup.js";
import { normalMeleeSlot } from "../../../../common/attack.js";
import { createNormal, normalTiming, strike } from "../attack.js";
import type { Journey, Pursuit } from "../card.js";
import type { Parameters, S3 } from "../parameters.js";
import type { Bellone } from "../unit.js";
import { returnStarted } from "./event.js";
import { anchor, move, restore } from "./movement.js";
import { advance, beginFlight, flightTicks, watch } from "./pursuit.js";

interface ReturnTrip {
    readonly returning: { readonly journey: Journey; readonly at: number } | null;
}

const permanent = {
    expiration: { type: "INFINITE" },
    enabled: true,
    durable: true,
    resistable: false,
} as const;
const id = "bellone/settlement";

function returnHome(
    battle: State,
    host: Ref<Bellone>,
    journey: Journey,
    skill: Ref<skills.Skill<ReturnTrip>>,
    lethal: boolean,
) {
    battle = skills.setState(battle, skill, {
        returning: { journey, at: battle.tick + flightTicks },
    });
    battle = update(
        battle,
        host,
        compose(
            removeHook(actions.released, id),
            removeHook(lossCommitted, id),
            offense.removeAttackContribution(id),
            actions.removeSpeedContribution(id),
            actions.setRestriction({ id, group: null, value: { allows: () => false } }),
            skills.setRestriction("recoveryRestrictions", {
                id,
                group: null,
                value: { allows: () => false },
            }),
        ),
    );
    battle = actions.cancelForUnit(battle, host, "MODE_CHANGED");

    for (const effect of [
        undead,
        invincible,
        blockFree,
        stunImmunity,
        frozenImmunity,
        stunAnti,
        frozenAnti,
        ...(lethal ? [healFree, untargetable] : []),
    ]) {
        battle = effects.install<object, Bellone>(battle, host, effect, {
            ...permanent,
            source: host,
            scopes: [],
        }).state;
    }

    return host.get(battle)?.lifecycle === "ACTIVE"
        ? emitContentEvent(battle, returnStarted, { host })
        : battle;
}

function resume(battle: State, host: Ref<Bellone>, self: skills.Activation<Pursuit>, skill: S3) {
    const active = ref(self);
    battle = anchor(battle, host, self, skill);

    if (active.get(battle)?.lifecycle !== "ACTIVE") {
        return battle;
    }

    battle = update(
        battle,
        host,
        compose(
            offense.setAttackContribution({
                id,
                group: null,
                value: [modifier({ multiplier: skill.attack })],
            }),
            actions.setSpeedContribution({
                id,
                group: null,
                value: [modifier({ addition: skill.speed })],
            }),
            setHook(actions.released, {
                id,
                priority: 0,
                invoke(battle) {
                    const current = active.get(battle);
                    if (current?.lifecycle === "ACTIVE") {
                        battle = skills.setActivationState(battle, active, {
                            ...current.state,
                            idle: 0,
                            checkAt: battle.tick + skill.interval,
                        });
                    }

                    return { state: battle, value: undefined };
                },
            }),
            setHook(lossCommitted, {
                id,
                priority: 0,
                invoke(battle, { application, received }) {
                    const lethal =
                        application.after.hp === 1 && application.before.hp <= received.amount;
                    if (lethal && active.get(battle)?.lifecycle === "ACTIVE") {
                        battle = skills.cancel(battle, active, "LETHAL_DAMAGE");
                    }

                    return { state: battle, value: undefined };
                },
            }),
        ),
    );

    return effects.install(battle, host, undead, { ...permanent, source: host, scopes: [active] })
        .state;
}

export function createS3(talent: Parameters["tactics"], skill: S3) {
    const normal = createNormal(talent);
    const begin = startup.create("bellone/s3-begin", 5);
    const attack = createPrepared({
        ...normalMeleeSlot,
        id: "bellone/pursuit",
        ...strike(talent, {
            timing: normalTiming,
            sampleScale(battle) {
                const rolled = rng.chance(battle, skill.chance);

                return { state: rolled.state, value: rolled.value ? skill.scale : 1 };
            },
            beforeHit: watch(skill.listenTicks),
        }),
    });
    const definition: skills.Definition<ReturnTrip, Pursuit, Bellone> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: { returning: null } }),
        onEnter: restore,
        onTick(battle, host, self) {
            const trip = self.state.returning;

            return trip && battle.tick >= trip.at ? move(battle, host, trip.journey, null) : battle;
        },
        activation: {
            trigger: "MANUAL",
            startup: begin.id,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            accepts: (battle, host, self) =>
                host.get(battle)!.deployable.card !== null && !self.state.returning,
            initialize: (battle, host) => ({
                state: {
                    first: host,
                    origin: host.get(battle)!.occupancy.tile,
                    bond: null,
                    flight: null,
                    checkAt: battle.tick + skill.interval,
                    idle: 0,
                },
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host, self) => beginFlight(battle, host, self, true),
            onResume: (battle, host, self) => resume(battle, host, self, skill),
            onTick: (battle, host, self) => advance(battle, host, self, skill),
            onEnd: (battle, host, self, skillRef, end) =>
                host.get(battle)?.lifecycle === "ACTIVE"
                    ? returnHome(
                          battle,
                          host,
                          self.state,
                          skillRef,
                          end.type === "CANCELLED" && end.reason === "LETHAL_DAMAGE",
                      )
                    : battle,
        },
    };

    return {
        skill: definition,
        action: {
            definitions: [normal, begin, attack],
            select: (battle: State, self: Bellone) => ({
                state: battle,
                value: [self.skill.activation?.lifecycle === "ACTIVE" ? attack.id : normal.id],
            }),
        },
    };
}
