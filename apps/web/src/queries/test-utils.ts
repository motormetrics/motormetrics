import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { vi } from "vitest";

type ResultFactory<T> = T | (() => T | Promise<T>);

const resolveFactory = async <T>(factory: ResultFactory<T>): Promise<T> => {
  if (typeof factory === "function") {
    return (factory as () => T | Promise<T>)();
  }
  return factory;
};

interface QueryBuilder<T> {
  from: (...args: unknown[]) => QueryBuilder<T>;
  where: (...args: unknown[]) => QueryBuilder<T>;
  groupBy: (...args: unknown[]) => QueryBuilder<T>;
  orderBy: (...args: unknown[]) => QueryBuilder<T>;
  limit: (...args: unknown[]) => QueryBuilder<T>;
  innerJoin: (...args: unknown[]) => QueryBuilder<T>;
  leftJoin: (...args: unknown[]) => QueryBuilder<T>;
  having: (...args: unknown[]) => QueryBuilder<T>;
  as: (...args: unknown[]) => QueryBuilder<T>;
  then: (
    onFulfilled?: (value: T) => unknown,
    onRejected?: (reason: unknown) => void,
  ) => Promise<unknown>;
}

const whereMock = vi.fn();

const createQueryBuilder = <T>(factory: ResultFactory<T>): QueryBuilder<T> => {
  const builder: QueryBuilder<T> = {
    from: () => builder,
    where: (condition) => {
      whereMock(condition);
      return builder;
    },
    groupBy: () => builder,
    orderBy: () => builder,
    limit: () => builder,
    innerJoin: () => builder,
    leftJoin: () => builder,
    having: () => builder,
    as: () => builder,
    // biome-ignore lint/suspicious/noThenProperty: Required to make query builder thenable for async/await syntax
    then: (onFulfilled, onRejected) =>
      Promise.resolve(resolveFactory(factory)).then(onFulfilled, onRejected),
  };

  return builder;
};

const selectQueue: ResultFactory<unknown>[] = [];
const selectDistinctQueue: ResultFactory<unknown>[] = [];
const batchQueue: ResultFactory<unknown[]>[] = [];

const dequeue = (queue: ResultFactory<unknown>[]) => {
  const factory = queue.shift() ?? [];
  return createQueryBuilder(factory);
};

const mockDb = {
  select: vi.fn(() => dequeue(selectQueue)),
  selectDistinct: vi.fn(() => dequeue(selectDistinctQueue)),
  batch: vi.fn(
    async (
      queries: Array<{ then: (fn: (v: unknown) => void) => Promise<unknown> }>,
    ) => {
      // If batchQueue has a result, use it
      if (batchQueue.length > 0) {
        const factory = batchQueue.shift();
        return resolveFactory(factory ?? []);
      }
      // Otherwise resolve each query in the batch
      return Promise.all(queries.map((q) => q));
    },
  ),
  query: {
    cars: {
      findFirst: vi.fn(),
    },
  },
};

// Mock the Neon client to prevent database connection at import time
vi.mock("@neondatabase/serverless", () => ({
  neon: vi.fn(() => vi.fn()),
}));

vi.mock("@motormetrics/database/client", () => ({ db: mockDb }));

export const cacheLifeMock = vi.fn();
export const cacheTagMock = vi.fn();

vi.mock("next/cache", () => ({
  cacheLife: cacheLifeMock,
  cacheTag: cacheTagMock,
}));

export const queueSelect = (...results: ResultFactory<unknown>[]) => {
  selectQueue.push(...results);
};

export const queueSelectDistinct = (...results: ResultFactory<unknown>[]) => {
  selectDistinctQueue.push(...results);
};

export const queueBatch = (...results: ResultFactory<unknown[]>[]) => {
  batchQueue.push(...results);
};

/**
 * The newest month each query run so far allows, one list per `where`. The
 * mocked rows ignore the condition, so this is how a test sees the limit.
 */
export const monthLimits = (): unknown[][] =>
  whereMock.mock.calls.map(([condition]) => {
    if (!condition) {
      return [];
    }
    const { params, sql } = new PgDialect().sqlToQuery(condition as SQL);
    return [...sql.matchAll(/"month" <= \$(\d+)/g)].map(
      ([, position]) => params[Number(position) - 1],
    );
  });

export const resetDbMocks = () => {
  whereMock.mockClear();
  selectQueue.length = 0;
  selectDistinctQueue.length = 0;
  batchQueue.length = 0;
  mockDb.select.mockClear();
  mockDb.selectDistinct.mockClear();
  mockDb.batch.mockClear();
  mockDb.query.cars.findFirst.mockReset();
  cacheLifeMock.mockClear();
  cacheTagMock.mockClear();
};

export const dbMock = mockDb;
