import { describe, expect, it } from "vitest";
import { entriesWord, minutesWord } from "./plural";

describe("entriesWord", () => {
  it.each([
    [0, "записей"],
    [1, "запись"],
    [2, "записи"],
    [4, "записи"],
    [5, "записей"],
    [11, "записей"],
    [12, "записей"],
    [14, "записей"],
    [21, "запись"],
    [22, "записи"],
    [25, "записей"],
    [101, "запись"],
    [111, "записей"],
    [112, "записей"],
  ])("%i → %s", (count, expected) => {
    expect(entriesWord(count)).toBe(expected);
  });
});

describe("minutesWord", () => {
  it.each([
    [1, "минуту"],
    [3, "минуты"],
    [15, "минут"],
  ])("%i → %s", (count, expected) => {
    expect(minutesWord(count)).toBe(expected);
  });
});
