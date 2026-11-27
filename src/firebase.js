
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyBq9vWBcFjoBuppTsGMsde0HLH4TnTOrVE",
  authDomain: "bionicle-collection-manager.firebaseapp.com",
  projectId: "bionicle-collection-manager",
  storageBucket: "bionicle-collection-manager.firebasestorage.app",
  messagingSenderId: "132952940356",
  appId: "1:132952940356:web:346de3627239398bc44111"
};

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);
export const auth = getAuth(app);
