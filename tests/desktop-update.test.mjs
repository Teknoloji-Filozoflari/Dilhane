import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_UPDATE_SETTINGS,
  parseUpdateSettings,
  serializeUpdateSettings,
  shouldOffer,
  updatesAllowed,
} from "../desktop/update-settings.mjs";

test("unreadable or hand-edited settings fall back to safe defaults", () => {
  assert.deepEqual(parseUpdateSettings("not json"), DEFAULT_UPDATE_SETTINGS);
  assert.deepEqual(parseUpdateSettings("null"), DEFAULT_UPDATE_SETTINGS);
  assert.deepEqual(parseUpdateSettings('{"check":false,"skip":"1.2.3"}'), {
    check: false,
    skip: "1.2.3",
  });
  // A skip value that is not a version never silences anything.
  assert.equal(parseUpdateSettings('{"skip":"latest"}').skip, "");
  assert.equal(parseUpdateSettings('{"skip":["1.0.0"]}').skip, "");
  // Only an explicit false turns checks off.
  assert.equal(parseUpdateSettings('{"check":0}').check, true);
});

test("settings round-trip and drop unknown fields", () => {
  const text = serializeUpdateSettings({
    check: false,
    skip: "2.0.0-beta.1",
    token: "x",
  });
  assert.deepEqual(JSON.parse(text), { check: false, skip: "2.0.0-beta.1" });
  assert.deepEqual(
    parseUpdateSettings(text),
    JSON.parse(text),
    "serialized text must parse back to the same settings",
  );
  assert.equal(JSON.parse(serializeUpdateSettings({ skip: "bad" })).skip, "");
});

test("update checks only run in the packaged app and when nobody opted out", () => {
  const settings = { check: true, skip: "" };
  assert.equal(updatesAllowed({ settings, env: {}, packaged: true }), true);
  assert.equal(updatesAllowed({ settings, env: {}, packaged: false }), false);
  assert.equal(
    updatesAllowed({ settings: { check: false }, env: {}, packaged: true }),
    false,
  );
  for (const value of ["1", "true", "yes"])
    assert.equal(
      updatesAllowed({
        settings,
        env: { ENGLISH_DESK_DISABLE_UPDATES: value },
        packaged: true,
      }),
      false,
    );
  assert.equal(
    updatesAllowed({
      settings,
      env: { ENGLISH_DESK_DISABLE_UPDATES: "0" },
      packaged: true,
    }),
    true,
  );
});

test("a skipped version stays quiet unless the user asks", () => {
  const settings = { check: true, skip: "0.3.0" };
  assert.equal(
    shouldOffer({ version: "0.3.0", settings, manual: false }),
    false,
  );
  assert.equal(shouldOffer({ version: "0.3.0", settings, manual: true }), true);
  assert.equal(
    shouldOffer({ version: "0.3.1", settings, manual: false }),
    true,
  );
});
