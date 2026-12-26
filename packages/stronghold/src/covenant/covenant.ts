export type Covenant =
    | "YAN"
    | "SARGON"
    | "VICTORIA"
    | "KJERAG"
    | "AEGIR"
    | "SIRACUSA"
    | "KAZIMIERZ"
    | "URSUS"
    | "IBERIA"
    | "LEITHANIEN"
    | "PRECISION"
    | "SWIFTNESS"
    | "DEXTERITY"
    | "FORTITUDE"
    | "ASSISTANCE"
    | "RAID"
    | "INDOMITABLE"
    | "CONVERGENCE"
    | "ARCANE"
    | "SUPPORT_OPERATOR"
    | "SOLITUDE"
    | "MASTERY"
    | "HARMONY"
    | "FORESIGHT"
    | "MIRACLE"
    | "INVESTOR";

export interface CovenantState {
    readonly permanent: number;
    readonly temporary: number;
    readonly claimedMilestones: ReadonlySet<number>;
}
