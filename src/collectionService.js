
import {
  collection,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
} from "firebase/firestore";

import { db } from "./firebase";

function entriesCollection(uid) {
  return collection(db, "users", uid, "entries");
}

export async function loadEntries(uid) {
  const snapshot = await getDocs(entriesCollection(uid));

  return snapshot.docs.map((document) => ({
    id: document.id,
    ...document.data(),
  }));
}

export async function addEntry(uid, entry) {
  const result = await addDoc(entriesCollection(uid), entry);
  return result.id;
}

export async function updateEntry(uid, entryId, changes) {
  const entryRef = doc(db, "users", uid, "entries", entryId);
  await updateDoc(entryRef, changes);
}

export async function deleteEntry(uid, entryId) {
  const entryRef = doc(db, "users", uid, "entries", entryId);
  await deleteDoc(entryRef);
}
