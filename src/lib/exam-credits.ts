/** Credits consumed for each clinical view painted and projected onto the 3D arch. */
export const CREDITS_PER_VIEW = 1;

/** Credits a complete exam consumes for the given number of views.
 * @param views - Views to paint.
 * @returns Credits required.
 */
export function examCredits(views: number): number {
  return views * CREDITS_PER_VIEW;
}
