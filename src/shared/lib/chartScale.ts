export interface NiceScale {
    /** Top of the axis: a multiple of `step`, not below the data maximum. */
    max: number;
    step: number;
    /** From 0 up to `max`, ascending. */
    ticks: number[];
}

/** Round axis for a bar chart: ticks at 1 / 2 / 2.5 / 5 x 10^n (0, 1M, 2M, 3M, 4M), about `intervals` of them. */
export const niceScale = (dataMax: number, intervals = 4): NiceScale => {
    if (!Number.isFinite(dataMax) || dataMax <= 0) {
        return { max: intervals, step: 1, ticks: Array.from({ length: intervals + 1 }, (_, i) => i) };
    }

    const rough = dataMax / intervals;
    const magnitude = 10 ** Math.floor(Math.log10(rough));
    const fraction = rough / magnitude;
    const niceFraction = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 5 ? 5 : 10;

    const step = niceFraction * magnitude;
    const count = Math.ceil(dataMax / step - 1e-9);
    return { max: count * step, step, ticks: Array.from({ length: count + 1 }, (_, i) => i * step) };
};
