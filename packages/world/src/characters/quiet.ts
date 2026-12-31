/** Ends in a moment when nothing else has to be done, or after a while. */
export const quiet = () =>
  new Promise<void>((done) => {
    if (typeof requestIdleCallback === "function") requestIdleCallback(() => done(), { timeout: 1500 });
    else setTimeout(done, 60);
  });
