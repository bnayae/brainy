import { type ContentPack, defineStreet } from "@brainy/game-sdk";
import { type BoneTask, boneTask } from "../logic";
import same from "../packs/body-bones.json";

/** One bone in every body: on the plate of bronze in the hall of skeletons. */
export const bones = defineStreet<BoneTask>({
  id: "body-bones",
  place: "body",
  title: "מצאו את העצם",
  summary: "מוצאים עצם, ורואים אותה אצל אדם, כלב ועטלף",
  subjects: ["מדעים", "ביולוגיה"],
  skills: [
    { id: "bones-names", name: "איפה נמצאות העצמות הגדולות בגוף", needs: [] },
    { id: "bones-same", name: "אותן עצמות נמצאות בגופים שונים, בצורה ובאורך אחרים", needs: ["bones-names"] },
  ],
  ages: { from: 7 },
  item: boneTask,
  packs: [same] as ContentPack<unknown>[] as ContentPack<BoneTask>[],
});
