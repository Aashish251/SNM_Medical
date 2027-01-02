jest.mock('../config/database', () => ({ promisePool: { execute: jest.fn(), getConnection: jest.fn() } }));
const jwt = require('jsonwebtoken');
const { promisePool } = require('../config/database');
const { issueSession, loadSession } = require('../services/session');
const { uploadFile } = require('../utils/filePathHelper');
const proofs = require('../services/resetProof');
const auth = require('../services/auth');
const { isAdmin, isSelfOrAdmin, isStaff } = require('../middlewares/role');
const account = { reg_id: 29, login_id: 'staff-fixture', user_type: 'ms', password: 'synthetic-hash' };
beforeEach(() => promisePool.execute.mockReset());
afterEach(() => jest.useRealTimers());

test('one recovery proof per account, one use, and ten-minute expiry', () => {
  jest.useFakeTimers();
  const previous = proofs.issue(1);
  const current = proofs.issue(1);
  expect(proofs.consume(previous)).toBeNull();
  expect(proofs.consume(current)).toBe(1);
  expect(proofs.consume(current)).toBeNull();
  const expired = proofs.issue(2);
  jest.advanceTimersByTime(600000);
  expect(proofs.consume(expired)).toBeNull();
});

test('verification returns only the opaque grant and reset confirms the stored credential', async () => {
  promisePool.execute.mockResolvedValueOnce([[[{ status: 'PASS', reg_id: 29 }]]]);
  const result = await auth.validateForgotPassword({ email: 'staff@example.test', mobileNo: '1234567890' });
  expect(Object.keys(result.data)).toEqual(['resetToken']);
  let saved;
  promisePool.execute.mockImplementationOnce(async (_sql, [id, hash]) => { expect(id).toBe(29); saved = hash; return [[]]; });
  promisePool.execute.mockImplementationOnce(async () => [[[{ password: saved }]]]);
  const request = { ...result.data, newPassword: 'ExamplePassword', confirmPassword: 'ExamplePassword' };
  await expect(auth.resetPassword(request)).resolves.toMatchObject({ success: true });
  await expect(auth.resetPassword(request)).rejects.toMatchObject({ status: 400 });
  expect(promisePool.execute).toHaveBeenCalledTimes(3);
});

test('unknown verification results disclose no account or answer details', async () => {
  promisePool.execute.mockResolvedValueOnce([[[{ status: 'UNKNOWN', reg_id: 29 }]]]);
  const result = await auth.validateForgotPassword({ email: 'staff@example.test', mobileNo: '1234567890' });
  expect(result.success).toBe(false);
  expect(result.data).toBeUndefined();
});

test('renewal requires an active matching account and credential under the absolute age limit', async () => {
  const claims = jwt.decode(issueSession(account));
  promisePool.execute.mockResolvedValueOnce([[account]]).mockResolvedValueOnce([[]])
    .mockResolvedValueOnce([[{ ...account, user_type: 'other' }]]).mockResolvedValueOnce([[{ ...account, password: 'new-hash' }]]);
  await expect(loadSession(claims)).resolves.toEqual(account);
  for (let i = 0; i < 3; i++) await expect(loadSession(claims)).resolves.toBeNull();
  await expect(loadSession({ ...claims, started: claims.started - 43200 })).resolves.toBeNull();
  expect(promisePool.execute).toHaveBeenCalledTimes(4);
});

test.each([
  [isAdmin, 'ms', '29', false], [isAdmin, 'admin', '29', true], [isStaff, 'other', '29', false],
  [isStaff, 'ms', '29', true], [isSelfOrAdmin, 'ms', '29', true], [isSelfOrAdmin, 'ms', '30', false],
])('role boundary for %p / %s / %s', (guard, userType, regId, allowed) => {
  const next = jest.fn();
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
  guard({ user: { userId: 29, userType }, params: { regId } }, res, next);
  if (allowed) expect(next).toHaveBeenCalledTimes(1);
  else expect(res.status).toHaveBeenCalledWith(403);
});

test('duty chart CSV preserves numeric indexes and treats formula-like text as text', async () => {
  const duty = require('../services/dutyChartService');
  const chart = { department: 'Test', year: 2026, entries: [{ name: 'Staff, A', contact: '+1234', sewaLocation: '=Clinic', shift: 'Day' }] };
  const lookup = jest.spyOn(duty, 'getChartById').mockResolvedValue(chart);
  try {
    const { content } = await duty.exportChart('fixture');
    expect(content.split('\n')[1]).toBe(`"1","Staff, A","'+1234","'=Clinic","Day"`);
  } finally { lookup.mockRestore(); }
});

test('mismatched file content is removed from staging before any upload', async () => {
  const fs = require('node:fs/promises');
  const path = require('node:path');
  const os = require('node:os');
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'snm-upload-'));
  const file = path.join(directory, 'fixture');
  try {
    await fs.writeFile(file, 'plain text fixture');
    await expect(uploadFile({ path: file, originalname: 'portrait.png' }, 'profile')).rejects.toThrow('Invalid file contents');
    await expect(fs.stat(file)).rejects.toMatchObject({ code: 'ENOENT' });
  } finally { await fs.rm(directory, { recursive: true, force: true }); }
});

describe('bulk staff updates', () => {
  const { updateSelectedUsers } = require('../services/searchService');
  const patches = [{ reg_id: 2, is_present: 1 }, { reg_id: 1, pass_entry: 0 }];
  let db;
  beforeEach(() => {
    db = { beginTransaction: jest.fn(), execute: jest.fn(), commit: jest.fn(), rollback: jest.fn(), release: jest.fn() };
    promisePool.getConnection.mockReset().mockResolvedValue(db);
  });
  test('validates all targets before the first write and commits only after all updates', async () => {
    db.execute.mockResolvedValueOnce([[{ reg_id: 1 }, { reg_id: 2 }]]).mockResolvedValue([{}]);
    await expect(updateSelectedUsers(patches)).resolves.toBe(true);
    expect(db.execute.mock.calls[0][1]).toEqual([1, 2]);
    expect(db.execute.mock.calls[1][1]).toEqual([0, 1]);
    expect(db.commit).toHaveBeenCalledTimes(1);
  });
  test('rolls back a batch when a later write fails', async () => {
    db.execute.mockResolvedValueOnce([[{ reg_id: 1 }, { reg_id: 2 }]]).mockResolvedValueOnce([{}]).mockRejectedValueOnce(new Error('fixture failure'));
    await expect(updateSelectedUsers(patches)).rejects.toThrow('fixture failure');
    expect(db.rollback).toHaveBeenCalledTimes(1);
    expect(db.commit).not.toHaveBeenCalled();
    expect(db.release).toHaveBeenCalledTimes(1);
  });
  test('rejects an empty patch or a missing target', async () => {
    await expect(updateSelectedUsers([{ reg_id: 2 }])).rejects.toMatchObject({ status: 400 });
    expect(promisePool.getConnection).not.toHaveBeenCalled();
    db.execute.mockResolvedValueOnce([[]]);
    await expect(updateSelectedUsers(patches)).rejects.toMatchObject({ status: 404 });
    expect(db.execute).toHaveBeenCalledTimes(1);
  });
});
