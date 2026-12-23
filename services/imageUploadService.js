import { getDownloadURL, ref, uploadString } from "firebase/storage";
import { randomUUID } from "expo-crypto";
import { storage } from "../config/firebase";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export async function uploadListingImage(dataUrl, uid) {
  if (!uid) throw new Error("Sign in as a property owner to upload listing photos.");
  if (typeof dataUrl !== "string") throw new Error("Choose a valid image.");

  const match = dataUrl.match(/^data:image\/(jpeg|png|webp);base64,([\s\S]+)$/i);
  if (!match) throw new Error("Only JPEG, PNG, or WebP images are supported.");
  const estimatedBytes = Math.floor((match[2].length * 3) / 4);
  if (estimatedBytes > MAX_IMAGE_BYTES) throw new Error("Image must be 5 MB or smaller.");

  const imageRef = ref(storage, `listing-images/${uid}/${randomUUID()}`);
  const contentType = `image/${match[1].toLowerCase()}`;
  const uploaded = await uploadString(imageRef, dataUrl, "data_url", { contentType });
  return getDownloadURL(uploaded.ref);
}
