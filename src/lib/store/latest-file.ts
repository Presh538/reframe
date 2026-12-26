/** Files are read and checked in the background, so an earlier one can finish last. */
let latest = 0

/** Call when a file is chosen. The answer says whether it is still the latest. */
export function beginFile(): () => boolean {
  const mine = ++latest
  return () => mine === latest
}
