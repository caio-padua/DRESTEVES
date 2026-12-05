import { describe, expect, it } from "vitest";
import {
  brazilLocations,
  citiesForState,
  evaluationData,
  evaluationMedia,
  mediaError,
} from "@/lib/evaluation";

describe("Evaluation data binding", () => {
  it("keeps front and each side in independent fields", () => {
    expect(evaluationMedia.find((slot) => slot.angle === "front")?.key).toBe("photo_face_front");
    expect(evaluationMedia.find((slot) => slot.angle === "right")?.key).toBe("photo_profile_right");
    expect(evaluationMedia.find((slot) => slot.angle === "left")?.key).toBe("photo_profile_left");
    expect(new Set(evaluationMedia.map((slot) => slot.key)).size).toBe(evaluationMedia.length);
  });
  it("keeps the video separate from photos", () => {
    expect(evaluationMedia.filter((slot) => slot.kind === "video").map((slot) => slot.key)).toEqual(
      ["video_smile"],
    );
  });
  it("offers all states and only cities in the selected state", () => {
    expect(brazilLocations).toHaveLength(27);
    expect(citiesForState("SP").find((city) => city.name === "Mogi das Cruzes")?.id).toBe(
      "3530607",
    );
    expect(citiesForState("RJ").some((city) => city.name === "Mogi das Cruzes")).toBe(false);
    expect(citiesForState("")).toEqual([]);
  });
  it("does not mix videos and images", () => {
    expect(mediaError({ type: "video/mp4", size: 1000 }, "photo")).not.toBeNull();
    expect(mediaError({ type: "image/jpeg", size: 1000 }, "video")).not.toBeNull();
    expect(mediaError({ type: "image/jpeg", size: 1000 }, "photo")).toBeNull();
    expect(mediaError({ type: "video/mp4", size: 1000 }, "video")).toBeNull();
  });
  it("rejects oversized photos and video", () => {
    expect(mediaError({ type: "image/jpeg", size: 15 * 1024 * 1024 }, "photo")).toBeNull();
    expect(mediaError({ type: "image/jpeg", size: 15 * 1024 * 1024 + 1 }, "photo")).not.toBeNull();
    expect(mediaError({ type: "video/mp4", size: 100 * 1024 * 1024 + 1 }, "video")).not.toBeNull();
  });
  it("keeps the municipality ID and name as separate values", () => {
    const form = new FormData();
    form.set("state", "SP");
    form.set("city_id", "3530607");
    form.set("city_name", "Mogi das Cruzes");
    const data = evaluationData(form);
    expect(data.state).toBe("SP");
    expect(data.city_id).toBe("3530607");
    expect(data.city_name).toBe("Mogi das Cruzes");
  });
});

describe("media field names", () => {
  it("gives each of the three photos per angle its own field and keeps the video single", async () => {
    const { mediaFieldName, mediaLimit } = await import("@/lib/evaluation");
    expect(mediaLimit("photo")).toBe(3);
    expect(mediaLimit("video")).toBe(1);
    expect(mediaFieldName({ key: "photo_smile_close", kind: "photo" }, 0)).toBe("photo_smile_close_1");
    expect(mediaFieldName({ key: "photo_profile_right", kind: "photo" }, 2)).toBe("photo_profile_right_3");
    expect(mediaFieldName({ key: "video_smile", kind: "video" }, 0)).toBe("video_smile");
  });
});
