/**
 * Removes the optional edit id before validating a create payload.
 *
 * Create schemas are strict and do not declare `id`; sending `id: undefined`
 * makes zod reject the whole payload with `unrecognized_keys`.
 */
export const withoutCreateId = <T extends { id?: number }>(
  input: T
): Omit<T, 'id'> => {
  const { id: _id, ...values } = input;
  return values;
};
