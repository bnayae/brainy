/** The side of the Android app (SharingPlugin.java). */
interface Phone {
  Sharing?: {
    /** Opens the sheet of the phone, where a grown-up chooses to whom. Nothing is sent before that. */
    send(what: { picture: string; text: string }): Promise<void>;
    /** Puts the picture among the pictures of the phone. */
    save(what: { picture: string; name: string }): Promise<void>;
  };
}
const phone = () => (window as { Capacitor?: { Plugins?: Phone } }).Capacitor?.Plugins?.Sharing;
const NAME = "byebored.jpg";

const blobOf = (c: HTMLCanvasElement) =>
  new Promise<Blob>((done, no) =>
    c.toBlob((b) => (b ? done(b) : no(new Error("No picture"))), "image/jpeg", 0.9),
  );
const textOf = async (b: Blob) => {
  const bytes = new Uint8Array(await b.arrayBuffer());
  let all = "";
  for (let i = 0; i < bytes.length; i += 0x8000) all += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(all);
};
const fileOf = (b: Blob) => new File([b], NAME, { type: b.type });

/** Whether this device can hand a picture over to another app at all. Saving it always works. */
export const canSend = () => {
  if (phone()) return true;
  try {
    return !!navigator.canShare?.({ files: [fileOf(new Blob([""], { type: "image/jpeg" }))] });
  } catch {
    return false;
  }
};
/** Hands it over to the device, which asks where to. "no": nothing was chosen there, and that is fine too. */
export async function send(picture: HTMLCanvasElement, text: string): Promise<"yes" | "no"> {
  const blob = await blobOf(picture);
  const own = phone();
  if (own) {
    await own.send({ picture: await textOf(blob), text });
    return "yes";
  }
  try {
    await navigator.share({ files: [fileOf(blob)], text });
    return "yes";
  } catch (e) {
    if ((e as Error).name === "AbortError") return "no";
    throw e;
  }
}
/** Keeps it on the device. "no": an older phone asks where to, and nothing was chosen there. */
export async function save(picture: HTMLCanvasElement): Promise<"yes" | "no"> {
  const blob = await blobOf(picture);
  const own = phone();
  if (own) {
    try {
      await own.save({ picture: await textOf(blob), name: NAME });
      return "yes";
    } catch (e) {
      if ((e as { code?: string }).code === "none") return "no";
      throw e;
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = NAME;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  return "yes";
}
