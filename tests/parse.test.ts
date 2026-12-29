import * as CSV from "$/index.ts";
import { assertEquals } from "@std/assert";

Deno.test("a final line break terminates the current record", () => {
  for (const eol of ["\n", "\r\n"]) {
    const text = `id,name${eol}1,John${eol}`;
    assertEquals(CSV.parse(text), [["id", "name"], ["1", "John"]]);
    assertEquals(CSV.parse(text, { type: "dictionary" }), [{ id: "1", name: "John" }]);
  }
  assertEquals(CSV.parse("a\n\n"), [["a"], [""]]);
  assertEquals(CSV.parse("a,"), [["a", ""]]);
  assertEquals(CSV.parse(""), [[""]]);
  assertEquals(CSV.parse("", { type: "array", ignoreEmptyLines: true }), []);
});

Deno.test("ignoreEmptyLines skips blank lines but not empty fields", () => {
  const rows = CSV.parse('\r\na\r\n\r\n""\r\n,\r\nb\r\n', {
    type: "array",
    ignoreEmptyLines: true
  });
  assertEquals(rows, [["a"], [""], ["", ""], ["b"]]);
});

Deno.test("single-column dictionaries retain their data rows", () => {
  const rows = CSV.parse('\nid\n1\n\n""\n2\n', {
    type: "dictionary",
    ignoreEmptyLines: true
  });
  assertEquals(rows, [{ id: "1" }, { id: "" }, { id: "2" }]);
});

Deno.test("parser #1", () => {
  const testInput = Deno.readTextFileSync("data/test1.csv");
  const data = CSV.parse<{ id: string; name: string; }>(testInput, {
    type: "dictionary",
    ignoreEmptyLines: true
  });

  assertEquals(data[1].name, "");
  assertEquals(data[2].name, ' in "quotes" ');
  assertEquals(data[3].name, "two\r\nlines");
  assertEquals(data[4].id, "");
});

Deno.test("parser #2", () => {
  const testInput = Deno.readTextFileSync("data/CaliforniaHousing.csv");
  const data = CSV.parse(testInput, {
    type: "array",
    mapper: (value) => isNaN(+value) ? value : +value
  });

  assertEquals(typeof data[0][0], "string");
  assertEquals(data[data.length - 1][0], -121.24);
});
