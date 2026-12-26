/**
 * Inter-stimulus interval: after each answer the stimulus surface goes blank for this long
 * before the next item appears. Standard psychophysics practice (it marks a new trial even
 * when two letters in a row point the same way, and stops an afterimage of one letter
 * carrying into the next). The answer request runs during the blank, so a fast server adds
 * no wait beyond it and a slower one is partly hidden by it.
 */
export const INTER_STIMULUS_MS = 200;

export const pause = (ms: number) => new Promise<void>((resolve) => { window.setTimeout(resolve, ms); });
