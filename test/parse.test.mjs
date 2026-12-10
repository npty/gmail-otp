import assert from "node:assert/strict";
import { test } from "node:test";
import { bodyText, findCode } from "../dist/parse.js";

test("code right after a keyword", () => {
  assert.equal(findCode("Your one time password is 695632"), "695632");
  assert.equal(findCode("Your verification code: 4821. Valid 10 min."), "4821");
});

test("keyword required", () => {
  assert.equal(findCode("Order 123456 has shipped"), null);
});

test("prefers number after keyword over earlier numbers", () => {
  assert.equal(findCode("Order 998877 verification code 1234"), "1234");
});

test("falls back to any standalone 4-8 digit number", () => {
  assert.equal(findCode("1234 is your OTP"), "1234");
});

test("ignores versions, decimals and long numbers", () => {
  assert.equal(findCode("OTP service v1.2345 ref 1234567890"), null);
});

test("bodyText decodes base64url and strips html", () => {
  const data = Buffer.from("<style>x{}</style><p>Code <b>9911</b></p>").toString("base64url");
  const text = bodyText({ parts: [{ mimeType: "text/html", body: { data } }] });
  assert.match(text, /Code\s+9911/);
  assert.doesNotMatch(text, /[<>]|x\{\}/);
});
