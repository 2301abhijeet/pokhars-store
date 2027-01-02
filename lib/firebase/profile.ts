import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import type { User } from "firebase/auth";
import { getFirebaseDb } from "@/lib/firebase/client";

export type CustomerProfile = {
  firstName: string;
  lastName: string;
  gender: "" | "Male" | "Female";
  profileEmail: string;
  mobileNumber: string;
};

export type CustomerProfileUpdate = Partial<CustomerProfile>;

function splitName(displayName: string) {
  const parts = displayName.trim().split(/\s+/).filter(Boolean);
  return { firstName: parts[0] ?? "", lastName: parts.slice(1).join(" ") };
}

export async function ensureCustomerProfile(user: User): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase Firestore is not configured.");

  const profileRef = doc(db, "users", user.uid);
  const existing = await getDoc(profileRef);
  const current = existing.exists() ? existing.data() : {};
  const name = splitName(user.displayName ?? "");
  const profile = {
    uid: user.uid,
    displayName: user.displayName ?? "",
    email: user.email ?? "",
    photoURL: user.photoURL ?? "",
    firstName: typeof current.firstName === "string" ? current.firstName : name.firstName,
    lastName: typeof current.lastName === "string" ? current.lastName : name.lastName,
    gender: typeof current.gender === "string" ? current.gender : "",
    profileEmail: typeof current.profileEmail === "string" ? current.profileEmail : (user.email ?? ""),
    mobileNumber: typeof current.mobileNumber === "string" ? current.mobileNumber : (user.phoneNumber ?? ""),
    updatedAt: serverTimestamp(),
    ...(!existing.exists() ? { createdAt: serverTimestamp() } : {}),
  };

  await setDoc(profileRef, profile, { merge: true });
}

export async function getCustomerProfile(user: User): Promise<CustomerProfile> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase Firestore is not configured.");
  const snapshot = await getDoc(doc(db, "users", user.uid));
  const data = snapshot.exists() ? snapshot.data() : {};
  const fallback = splitName(user.displayName ?? "");
  return {
    firstName: typeof data.firstName === "string" ? data.firstName : fallback.firstName,
    lastName: typeof data.lastName === "string" ? data.lastName : fallback.lastName,
    gender: data.gender === "Male" || data.gender === "Female" ? data.gender : "",
    profileEmail: typeof data.profileEmail === "string" ? data.profileEmail : (user.email ?? ""),
    mobileNumber: typeof data.mobileNumber === "string" ? data.mobileNumber : (user.phoneNumber ?? ""),
  };
}

export async function saveCustomerProfile(user: User, values: CustomerProfileUpdate): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase Firestore is not configured.");
  await setDoc(doc(db, "users", user.uid), {
    uid: user.uid,
    ...values,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}
