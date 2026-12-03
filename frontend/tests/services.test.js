import assert from "node:assert/strict";
import { test } from "node:test";
import { revolutionApiBase } from "../src/config/services.js";

test("public API defaults to Nielsen with explicit local development overrides", () => {
  assert.equal(
    revolutionApiBase(),
    "https://personal-website-53mf.onrender.com/revolution-rumble/api",
  );
  assert.equal(
    revolutionApiBase({
      VITE_REVOLUTION_API_URL: "http://localhost:5000/revolution-rumble/api/",
    }),
    "http://localhost:5000/revolution-rumble/api",
  );
  assert.equal(
    revolutionApiBase({
      VITE_API_URL: "https://legacy.example/revolution-rumble/",
    }),
    "https://legacy.example/revolution-rumble/api",
  );
  assert.equal(
    revolutionApiBase({
      VITE_API_URL: "https://old.example",
      VITE_REVOLUTION_API_URL: "https://new.example/revolution-rumble/api",
    }),
    "https://new.example/revolution-rumble/api",
  );
});
