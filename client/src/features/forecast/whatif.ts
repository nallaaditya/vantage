/**
 * "What if" scenarios on top of the current numbers. Everything is per 30 days so it can sit next to the
 * run-rate outlook. These are scenarios the user chooses, not predictions.
 */
export interface ScenarioInput {
    /** Value of leads lost for reasons the dealership can fix, scaled to 30 days */
    fixableValue30d: number;
    /** Share of those fixable losses that would be won back (0..1) */
    winBack: number;
    /** New leads in 30 days at the recent pace */
    leads30d: number;
    /** Extra conversion, in percentage points (2 = from 31% to 33%) */
    liftPoints: number;
    /** Average revenue of one delivered car */
    revenuePerCar: number;
}

export interface ScenarioResult {
    fromWinBack: number;
    fromConversion: number;
    total: number;
}

export function scenario(i: ScenarioInput): ScenarioResult {
    const fromWinBack = i.fixableValue30d * i.winBack;
    const fromConversion = i.leads30d * (i.liftPoints / 100) * i.revenuePerCar;
    return { fromWinBack, fromConversion, total: fromWinBack + fromConversion };
}
