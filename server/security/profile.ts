const detailFields = ['contact', 'location', 'githubUsername', 'skills', 'companyName'] as const;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

export function profileFields(input: unknown, registration = false): Record<string, unknown> {
  if (!isRecord(input)) throw new Error('Invalid user details');
  const output: Record<string, unknown> = {};
  for (const key of detailFields) {
    if (!Object.prototype.hasOwnProperty.call(input, key)) continue;
    const value = input[key];
    if (key === 'skills') {
      if (!Array.isArray(value) || value.length > 100 ||
          !value.every(item => typeof item === 'string' && item.length <= 100))
        throw new Error('Invalid skills');
    } else if (typeof value !== 'string' || value.length > 500) {
      throw new Error('Invalid profile field');
    }
    output[key] = value;
  }
  if (registration) {
    if (input.type !== 'CANDIDATE' && input.type !== 'RECRUITER') throw new Error('Invalid account type');
    output.type = input.type;
    output.appliedTo = [];
  }
  return output;
}

export function publicUser(user: any) {
  const value = user.toObject ? user.toObject() : { ...user };
  delete value.password;
  return value;
}
