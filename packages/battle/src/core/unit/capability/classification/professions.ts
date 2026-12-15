export const PROFESSIONS = {
    VANGUARD: ["PIONEER", "CHARGER", "STANDARD_BEARER", "TACTICIAN", "AGENT", "STRATEGIST"],
    GUARD: [
        "DREADNOUGHT",
        "FIGHTER",
        "CENTURION",
        "LORD",
        "ARTS_FIGHTER",
        "INSTRUCTOR",
        "SWORDMASTER",
        "SOLOBLADE",
        "LIBERATOR",
        "REAPER",
        "CRUSHER",
        "EARTHSHAKER",
        "PRIMAL_GUARD",
        "MERCENARY",
    ],
    DEFENDER: [
        "PROTECTOR",
        "GUARDIAN",
        "ARTS_PROTECTOR",
        "JUGGERNAUT",
        "FORTRESS",
        "DUELIST",
        "PRIMAL_PROTECTOR",
        "SENTRY_PROTECTOR",
    ],
    SNIPER: [
        "MARKSMAN",
        "ARTILLERYMAN",
        "FLINGER",
        "HEAVYSHOOTER",
        "DEADEYE",
        "BESIEGER",
        "SPREADSHOOTER",
        "HUNTER",
        "LOOPSHOOTER",
        "SKYBREAKER",
    ],
    CASTER: [
        "CORE_CASTER",
        "SPLASH_CASTER",
        "CHAIN_CASTER",
        "MECH_ACCORD_CASTER",
        "MYSTIC_CASTER",
        "PHALANX_CASTER",
        "BLAST_CASTER",
        "PRIMAL_CASTER",
        "SHAPER_CASTER",
    ],
    MEDIC: [
        "MEDIC",
        "MULTI_TARGET_MEDIC",
        "THERAPIST",
        "WANDERING_MEDIC",
        "INCANTATION_MEDIC",
        "CHAIN_MEDIC",
        "WATCHMAN",
    ],
    SUPPORTER: [
        "DECEL_BINDER",
        "HEXER",
        "SUMMONER",
        "BARD",
        "ABJURER",
        "ARTIFICER",
        "RITUALIST",
        "SUPPORTIVE_RANGER",
    ],
    SPECIALIST: [
        "PUSH_STROKER",
        "HOOKMASTER",
        "AMBUSHER",
        "EXECUTOR",
        "GEEK",
        "MERCHANT",
        "TRAPMASTER",
        "DOLLKEEPER",
        "ALCHEMIST",
        "SKYRANGER",
    ],
} as const;

export type Profession = keyof typeof PROFESSIONS;

export type SubProfession<P extends Profession = Profession> = (typeof PROFESSIONS)[P][number];

export type BaseProfession = Profession | "TOKEN" | "TRAP";

export type ProfessionPair<P extends BaseProfession = BaseProfession> = {
    readonly [K in P]: {
        readonly base: K;
        readonly sub: K extends Profession
            ? SubProfession<K>
            : K extends "TOKEN"
              ? SubProfession | null
              : null;
    };
}[P];
