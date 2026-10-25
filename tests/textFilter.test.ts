import { expect, test } from "bun:test";
import { Query, type TextOperator } from "../src";

const items = [
  { name: "apple" },
  { name: "Apple Pie" },
  { name: "pineapple" },
  { name: "100%" },
  { name: "a_b" },
  { name: "ÉCLAIR" },
  { name: null },
  { name: undefined },
];

const run = (op: TextOperator, value: string) =>
  Query.selectFrom(items)
    .where("name", op, value)
    .execute()
    .map((i) => i.name);

test("like is a case-sensitive substring match", () => {
  expect(run("like", "apple")).toEqual(["apple", "pineapple"]);
  expect(run("like", "Pie")).toEqual(["Apple Pie"]);
  expect(run("like", "pie")).toEqual([]);
});

test("ilike ignores case", () => {
  expect(run("ilike", "APPLE")).toEqual(["apple", "Apple Pie", "pineapple"]);
  expect(run("ilike", "éclair")).toEqual(["ÉCLAIR"]);
});

test("like and ilike take the value literally: no SQL wildcards, no regex", () => {
  for (const op of ["like", "ilike"] as const) {
    expect(run(op, "%")).toEqual(["100%"]);
    expect(run(op, "_")).toEqual(["a_b"]);
    expect(run(op, "%app%")).toEqual([]);
    expect(run(op, "a.b")).toEqual([]);
    expect(run(op, ".*")).toEqual([]);
  }
});

test("empty value matches every string, never nullish", () => {
  const strings = items
    .filter((i) => typeof i.name === "string")
    .map((i) => i.name);
  expect(run("like", "")).toEqual(strings);
  expect(run("ilike", "")).toEqual(strings);
});

test("text operators require a string value", () => {
  // @ts-expect-error
  expect(() => Query.selectFrom(items).where("name", "like", 1)).toThrow(
    TypeError,
  );
  // @ts-expect-error
  expect(() => Query.selectFrom(items).where("name", "ilike", null)).toThrow(
    TypeError,
  );
});

test("the old text operators are gone", () => {
  for (const op of [
    "contains",
    "icontains",
    "startsWith",
    "istartsWith",
    "endsWith",
    "iendsWith",
  ]) {
    // @ts-expect-error removed operator
    expect(() => Query.selectFrom(items).where("name", op, "a")).toThrow(
      TypeError,
    );
  }
});

test('where(key, "~", regex) tests the Key\'s text', () => {
  const result = Query.selectFrom(items)
    .where("name", "~", /^apple/i)
    .execute()
    .map((i) => i.name);
  expect(result).toEqual(["apple", "Apple Pie"]);
});

test("regex with g or y flags is rejected", () => {
  const data = [{ name: "apple" }];
  expect(() => Query.selectFrom(data).where("name", "~", /apple/g)).toThrow(
    TypeError,
  );
  expect(() => Query.selectFrom(data).where("name", "~", /apple/y)).toThrow(
    TypeError,
  );
  expect(() =>
    Query.selectFrom(data).where((eb) => eb("name", "~", /apple/gi)),
  ).toThrow(TypeError);
});

test("match is gone; use ~", () => {
  // @ts-expect-error removed operator
  expect(() => Query.selectFrom(items).where("name", "match", /pie$/i)).toThrow(
    TypeError,
  );
});

test("regex operators require a RegExp value", () => {
  expect(() =>
    // @ts-expect-error
    Query.selectFrom(items).where("name", "~", "^apple"),
  ).toThrow(TypeError);
  // @ts-expect-error
  expect(() => Query.selectFrom(items).where("name", "~", undefined)).toThrow(
    TypeError,
  );
});

test("eb accepts text operators and regex", () => {
  const result = Query.selectFrom(items)
    .where((eb) =>
      eb.or([eb("name", "ilike", "pie"), eb("name", "~", /^\d+%$/)]),
    )
    .execute()
    .map((i) => i.name);
  expect(result).toEqual(["Apple Pie", "100%"]);
});

test("text operator and regex type checks", () => {
  const query = Query.selectFrom([{ name: "a", price: 1 }]);
  query.where("name", "~", /a/);
  query.where("name", "ilike", "a");
  query.where("name", "like", "a");
  // @ts-expect-error unknown key
  query.where("unknown", "~", /a/);
  // @ts-expect-error a bare RegExp is no longer accepted; use "~"
  expect(() => query.where("name", /a/)).toThrow(TypeError);
  // @ts-expect-error text operators take a string, not a RegExp
  expect(() => query.where("name", "like", /a/)).toThrow(TypeError);
});
