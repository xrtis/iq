import { expect, test } from "bun:test";
import { Query } from "../src";

const items = [
  { name: "apple", price: 50, status: "fresh" as string | null },
  { name: "banana", price: 20, status: "ripe" },
  { name: "apricot", price: 120, status: null },
  { name: "cherry", price: 30, status: "rotten" },
];

const names = (result: { name: string }[]) => result.map((i) => i.name);

test("in passes when the Key's value is one of the list", () => {
  const result = Query.selectFrom(items)
    .where("status", "in", ["fresh", "ripe"])
    .execute();
  expect(names(result)).toEqual(["apple", "banana"]);
});

test("in works with numbers", () => {
  const result = Query.selectFrom(items)
    .where("price", "in", [20, 30])
    .execute();
  expect(names(result)).toEqual(["banana", "cherry"]);
});

test("in and not in reject an empty list", () => {
  const query = Query.selectFrom(items);
  expect(() => query.where("status", "in", [])).toThrow(RangeError);
  expect(() => query.where("status", "not in", [])).toThrow(RangeError);
  expect(() => query.where((eb) => eb("status", "in", []))).toThrow(RangeError);
});

test("in matches Nullish Values listed explicitly", () => {
  const result = Query.selectFrom(items)
    .where("status", "in", [null, "rotten"])
    .execute();
  expect(names(result)).toEqual(["apricot", "cherry"]);
});

test("in compares Dates by instant", () => {
  const dated = [
    { id: 1, at: new Date("2024-01-01") },
    { id: 2, at: new Date("2024-06-01") },
  ];
  const result = Query.selectFrom(dated)
    .where("at", "in", [new Date("2024-06-01")])
    .execute();
  expect(result.map((i) => i.id)).toEqual([2]);
});

test("in follows = for NaN: it never matches", () => {
  const result = Query.selectFrom([{ v: Number.NaN }, { v: 1 }])
    .where("v", "in", [Number.NaN, 1])
    .execute();
  expect(result).toEqual([{ v: 1 }]);
});

test("in snapshots the list when the Filter is added", () => {
  const list = ["fresh"];
  const query = Query.selectFrom(items).where("status", "in", list);
  list.push("ripe");
  expect(names(query.execute())).toEqual(["apple"]);
});

test("in works in the expression builder", () => {
  const result = Query.selectFrom(items)
    .where((eb) => eb.or([eb("status", "in", ["fresh"]), eb("price", "=", 30)]))
    .execute();
  expect(names(result)).toEqual(["apple", "cherry"]);
});

test("not in passes when the Key's value is none of the list", () => {
  const result = Query.selectFrom(items)
    .where("status", "not in", ["fresh", "ripe"])
    .execute();
  expect(names(result)).toEqual(["apricot", "cherry"]);
});

test("not in excludes Nullish Values only when listed", () => {
  const result = Query.selectFrom(items)
    .where("status", "not in", [null, "rotten"])
    .execute();
  expect(names(result)).toEqual(["apple", "banana"]);
});

test("not in compares Dates by instant", () => {
  const dated = [
    { id: 1, at: new Date("2024-01-01") },
    { id: 2, at: new Date("2024-06-01") },
  ];
  const result = Query.selectFrom(dated)
    .where("at", "not in", [new Date("2024-06-01")])
    .execute();
  expect(result.map((i) => i.id)).toEqual([1]);
});

test("not in works in the expression builder", () => {
  const result = Query.selectFrom(items)
    .where((eb) => eb("price", "not in", [20, 30]))
    .execute();
  expect(names(result)).toEqual(["apple", "apricot"]);
});

test("in accepts a readonly list", () => {
  const statuses = ["fresh", "ripe"] as const;
  const result = Query.selectFrom(items)
    .where("status", "in", statuses)
    .execute();
  expect(names(result)).toEqual(["apple", "banana"]);
});

test("in and not in require an array value", () => {
  const query = Query.selectFrom(items);
  // @ts-expect-error in requires a list
  expect(() => query.where("status", "in", "fresh")).toThrow(TypeError);
  // @ts-expect-error not in requires a list
  expect(() => query.where("status", "not in", "fresh")).toThrow(TypeError);
});

test("in type-checks the list against the Key", () => {
  const query = Query.selectFrom(items);
  // @ts-expect-error invalid value type
  query.where("price", "in", ["20"]);
  // @ts-expect-error invalid value type
  query.where((eb) => eb("price", "in", ["20"]));
  // @ts-expect-error invalid value type
  query.where("price", "not in", ["20"]);
});
