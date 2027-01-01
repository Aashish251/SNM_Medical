const express = require('express');
const request = require('supertest');

jest.mock('../config/database', () => ({ promisePool: { getConnection: jest.fn(), execute: jest.fn() } }));
jest.mock('../utils/logger', () => ({ info: jest.fn(), error: jest.fn() }));
const { promisePool } = require('../config/database');
const controller = require('../controllers/searchController');

const app = express();
app.use(express.json());
app.post('/master', controller.masterSearch);
app.post('/approve/:regId', controller.approveUser);
const search = body => request(app).post('/master').send(body);
const counts = (total, active, pending, deleted) => ({
  TOTAL_RECORDS: total, ACTIVE_USERS: active, PENDING_USERS: pending, DELETED_USERS: deleted,
});
const row = (id, approved = 0) => ({
  REG_ID: id, FULL_NAME: 'User ' + id, IS_PRESENT: 'NO', PASS_ENTRY: 'YES',
  is_approved: approved, is_deleted: 0,
});

let db;
beforeEach(() => {
  db = {
    query: jest.fn(), beginTransaction: jest.fn(), commit: jest.fn(),
    rollback: jest.fn(), release: jest.fn(), destroy: jest.fn(),
  };
  promisePool.getConnection.mockResolvedValue(db);
});

function result(rows, summary) {
  db.query.mockResolvedValueOnce([]).mockResolvedValueOnce([[rows, [summary], { affectedRows: 0 }]]);
}

it('uses filtered totals even when every user on the page is pending', async () => {
  result([row(8), row(7)], counts('12', '3', '7', '2'));
  const { body } = await search({
    searchKey: 'User', departmentId: '2', qualificationId: 3, sewaLocationId: 4,
    cityId: 5, stateId: 6, isPresent: 0, passEntry: '1', page: 3, limit: 2, sortBy: 'regId',
  }).expect(200);
  expect(db.query).toHaveBeenNthCalledWith(1, 'SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
  expect(db.query).toHaveBeenNthCalledWith(2, 'CALL sp_master_search(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    ['User', '2', 3, 4, 5, 6, 0, '1', 3, 2]);
  expect(db.query).toHaveBeenCalledTimes(2);
  expect(body).toMatchObject({
    success: true, total: 12, message: 'Found 12 record(s)',
    pagination: { current: 3, pageSize: 2, count: 2, total: 6, totalRecords: 12 },
    statistics: { totalUsers: 12, activeUsers: 3, pendingUsers: 7, deletedUsers: 2 },
    data: [{ regId: 7, isPresent: 0, passEntry: 1, isApproved: 0 }, { regId: 8 }],
  });
  expect(db.commit).toHaveBeenCalledTimes(1);
  expect(db.release).toHaveBeenCalledTimes(1);
});

it('keeps the original one-result-set procedure usable during rollout and rollback', async () => {
  db.query.mockResolvedValueOnce([])
    .mockResolvedValueOnce([[[row(7)], { affectedRows: 0 }]])
    .mockResolvedValueOnce([[counts(11, 4, 5, 2)]]);
  const { body } = await search({ searchKey: 'User', departmentId: 2, isPresent: 0, passEntry: '1', limit: 1 }).expect(200);
  expect(db.query).toHaveBeenNthCalledWith(3,
    expect.stringContaining('department_id = ? AND is_present = ? AND pass_entry = ?'),
    ['%User%', '%User%', '%User%', '%User%', 2, 0, '1']);
  expect(body.statistics).toEqual({ totalUsers: 11, activeUsers: 4, pendingUsers: 5, deletedUsers: 2 });
  expect(body.pagination).toMatchObject({ count: 1, total: 11, totalRecords: 11 });
});

it('distinguishes zero matches from a page past the last match', async () => {
  result([], counts(0, 0, 0, 0));
  result([], counts(2, 1, 0, 1));
  const empty = await search({ searchKey: 'missing' }).expect(200);
  expect(empty.body.statistics).toEqual({ totalUsers: 0, activeUsers: 0, pendingUsers: 0, deletedUsers: 0 });
  expect(empty.body.pagination).toMatchObject({ total: 0, totalRecords: 0, count: 0 });
  const pastEnd = await search({ page: 4 }).expect(200);
  expect(pastEnd.body.data).toEqual([]);
  expect(pastEnd.body.pagination).toMatchObject({ current: 4, total: 1, totalRecords: 2, count: 0 });
  expect(pastEnd.body.statistics).toMatchObject({ totalUsers: 2, activeUsers: 1, deletedUsers: 1 });
});

it('returns fresh totals after approval across pages and sort orders', async () => {
  result([row(2)], counts(2, 1, 1, 0));
  result([row(1, 1)], counts(2, 2, 0, 0));
  promisePool.execute.mockResolvedValueOnce([{ affectedRows: 1 }]);
  const before = await search({ limit: 1 }).expect(200);
  expect(before.body.statistics.pendingUsers).toBe(1);
  await request(app).post('/approve/2').expect(200);
  expect(promisePool.execute).toHaveBeenCalledWith('CALL sp_update_IsApproved(?, ?)', ['2', 1]);
  const after = await search({ page: 2, limit: 1, sortOrder: 'DESC' }).expect(200);
  expect(after.body.statistics).toEqual({ totalUsers: 2, activeUsers: 2, pendingUsers: 0, deletedUsers: 0 });
});

it('rolls back instead of inventing statistics for an incomplete procedure response', async () => {
  result([row(4)], { TOTAL_RECORDS: 90 });
  await search({}).expect(500);
  expect(db.rollback).toHaveBeenCalledTimes(1);
  expect(db.commit).not.toHaveBeenCalled();
  expect(db.release).toHaveBeenCalledTimes(1);
});
