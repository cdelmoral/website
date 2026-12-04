import { expect, test } from "@playwright/test";
import { generateMengerSponge } from "../src/lib/specimen/menger";
import { renderOrthographic } from "../src/lib/specimen/orthographic";

test("depth two yields 400 retained cubes and a reproducible exposed surface", () => {
  const sponge = generateMengerSponge(2);
  expect(sponge.cubeCount).toBe(400);
  expect(sponge.faces).toHaveLength(1056);
  expect(generateMengerSponge(2)).toEqual(sponge);
  const drawing = renderOrthographic(sponge.faces);
  expect(drawing.paths).toContain("<path");
  expect(renderOrthographic(generateMengerSponge(2).faces)).toEqual(drawing);
});
