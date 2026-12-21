import { emitContentEvent, type State } from "../../../../../../core/battle/index.js";
import {
    receiving,
    type ReceivingHook,
} from "../../../../../../core/battle/resource/hp/decrease.js";
import { ref } from "../../../../../../core/common/ref.js";
import * as effects from "../../../../../../core/effect/index.js";
import {
    blockFree,
    blockSkillActivation,
    blockSpRecovery,
    stunImmunity,
    frozenImmunity,
    stunAnti,
    frozenAnti,
} from "../../../../../../core/effects/abnormal/index.js";
import { invincible } from "../../../../../../core/effects/protection/index.js";
import { compose, removeHook, setHook, update } from "../../../../../../core/unit/index.js";
import * as actions from "../../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import * as paidCast from "../../../../../common/actions/paid-cast.js";
import { createNormal, createAttack } from "../../attack.js";
import { timing, enhance, clear } from "../combat.js";
import type { S3 } from "../parameters.js";
import type { Bloodline } from "../talent.js";
import type { Ulpianus } from "../unit.js";
import { createAnchor } from "./anchor.js";
import { journeyCard, pending, type Voyage } from "./card.js";
import { returnStarted } from "./event.js";
import { hold, lock, mark, restore, returnHome, type Mode } from "./movement.js";

export function createS3(skill: S3, bloodline: Bloodline, healing: ReceivingHook) {
    const normal = createNormal(timing(16));
    const mode = createAttack("ulpianus/s3-attack", timing(19));
    const anchor = createAnchor(skill, bloodline);
    const bonus = enhance(skill);
    const definition: skills.Definition<Mode, Voyage, Ulpianus> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: { transit: null } }),
        onEnter: (battle, host, self) => restore(battle, host, self, bloodline, healing),
        onTick(battle, host, self) {
            const { transit } = self.state;
            if (!transit || battle.tick < transit.at) {
                return battle;
            }
            if (transit.type === "RETURN") {
                return returnHome(battle, host, transit.journey, bloodline);
            }

            battle = skills.setState(battle, ref(self), { transit: null });
            const unlock = actions.removeRestriction(lock);

            return update(
                battle,
                host,
                transit.type === "BACK" ? compose(unlock, setHook(receiving, healing)) : unlock,
            );
        },
        activation: {
            trigger: "MANUAL",
            startup: null,
            ignoreRestrictions: [],
            cost: skill.cost,
            requirement: skill.cost,
            accepts(battle, host, self) {
                const { card } = host.get(battle)!.deployable;

                return (
                    card !== null &&
                    !self.state.transit &&
                    pending(journeyCard(battle, card)) === null
                );
            },
            initialize: () => ({
                state: { journey: null },
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                battle = update(battle, host, bonus);

                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = actions.cancelForUnit(battle, host, "MODE_CHANGED");

                return paidCast.start(battle, host, ref(self), anchor, "INTERRUPTED");
            },
            onResume(battle, host, self) {
                battle = update(battle, host, bonus);

                return ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? mark(battle, host, self, skill)
                    : battle;
            },
            operations: { STOP: (battle, _host, self) => skills.finish(battle, ref(self)) },
            onEnd(battle, host, self, skillRef) {
                if (host.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                const { journey } = self.state;
                if (!journey) {
                    battle = paidCast.cancel(
                        battle,
                        host,
                        ref(self),
                        anchor,
                        (state) => state.round.data.activation,
                        "MODE_CHANGED",
                    );

                    battle = actions.cancelForUnit(
                        battle,
                        host,
                        "MODE_CHANGED",
                        (_battle, { definition }) => definition === mode,
                    );

                    return update(battle, host, clear(skill.id));
                }

                battle = skills.setState(battle, skillRef, {
                    transit: { type: "RETURN", journey, at: battle.tick + 10 },
                });
                battle = update(
                    battle,
                    host,
                    compose(clear(skill.id), hold, removeHook(receiving, healing.id)),
                );
                battle = actions.cancelForUnit(battle, host, "MODE_CHANGED");

                for (const effect of [
                    invincible,
                    blockSpRecovery,
                    blockSkillActivation,
                    blockFree,
                    stunImmunity,
                    frozenImmunity,
                    stunAnti,
                    frozenAnti,
                ]) {
                    battle = effects.install(battle, host, effect, {
                        source: host,
                        scopes: [],
                        enabled: true,
                        durable: false,
                        resistable: false,
                        expiration: { type: "INFINITE" },
                    }).state;
                }

                return host.get(battle)?.lifecycle === "ACTIVE"
                    ? emitContentEvent(battle, returnStarted, { host })
                    : battle;
            },
        },
    };

    return {
        skill: definition,
        action: {
            definitions: [normal, anchor, mode],
            select: (battle: State, self: Ulpianus) => ({
                state: battle,
                value: self.action.actions.get(anchor)!.execution
                    ? []
                    : [self.skill.activation?.lifecycle === "ACTIVE" ? mode.id : normal.id],
            }),
        },
    };
}
