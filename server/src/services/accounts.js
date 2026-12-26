import { check } from '../lib/errors.js';
import { hashPassword, passwordMatches } from '../lib/password.js';
import { User } from '../models/User.js';

export const accountView = (user) => user && {
  id: String(user._id),
  name: user.name,
  email: user.demoGroup ? null : user.email,
  language: user.language,
  demo: Boolean(user.demoGroup),
};

export async function register({ name, email, password, language }) {
  check(!(await User.exists({ email })), 'EMAIL_TAKEN');
  const passwordHash = await hashPassword(password);
  try {
    return await User.create({ name, email, passwordHash, language });
  } catch (error) {
    check(error.code !== 11000, 'EMAIL_TAKEN');
    throw error;
  }
}

export async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash').lean();
  check(await passwordMatches(password, user?.passwordHash), 'WRONG_LOGIN');
  return user;
}

export const updateAccount = (user, changes) => User
  .findByIdAndUpdate(user._id, { $set: changes }, { returnDocument: 'after', runValidators: true })
  .lean();

export async function changePassword(user, { current, next }) {
  check(!user.demoGroup, 'DEMO_ACCOUNT');
  const { passwordHash } = await User.findById(user._id).select('+passwordHash').lean();
  check(await passwordMatches(current, passwordHash), 'WRONG_PASSWORD');
  await User.updateOne({ _id: user._id }, { $set: { passwordHash: await hashPassword(next) } });
}
