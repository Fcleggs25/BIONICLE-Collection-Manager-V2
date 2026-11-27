
import { useState } from "react";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "./firebase";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(event) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch {
      setError("Sign-in failed. Check your email and password.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={styles.page}>
      <form onSubmit={handleLogin} style={styles.form}>
        <div style={styles.logo}>B</div>
        <h1>BIONICLE</h1>
        <p style={styles.subtitle}>COLLECTION MANAGER</p>

        <h2>Welcome back</h2>
        <p style={styles.description}>
          Sign in to access your collection.
        </p>

        <label style={styles.label}>Email</label>
        <input
          style={styles.input}
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />

        <label style={styles.label}>Password</label>
        <input
          style={styles.input}
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />

        {error && <p style={styles.error}>{error}</p>}

        <button style={styles.button} disabled={loading}>
          {loading ? "Signing in..." : "Sign In"}
        </button>
      </form>
    </main>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    display: "grid",
    placeItems: "center",
    background: "#0b0e14",
    color: "#f5f6fa",
    fontFamily: "Arial, sans-serif",
    padding: 20,
  },
  form: {
    width: "100%",
    maxWidth: 390,
    padding: 32,
    background: "#171d28",
    border: "1px solid #293243",
    borderRadius: 14,
    display: "flex",
    flexDirection: "column",
  },
  logo: {
    width: 42,
    height: 42,
    display: "grid",
    placeItems: "center",
    background: "#e8174b",
    borderRadius: 12,
    fontSize: 24,
    fontWeight: "bold",
  },
  subtitle: {
    color: "#8b96aa",
    fontSize: 10,
    letterSpacing: 2,
    marginTop: -12,
  },
  description: {
    color: "#9ba6b8",
    fontSize: 14,
    marginBottom: 24,
  },
  label: {
    fontSize: 13,
    marginBottom: 7,
  },
  input: {
    background: "#0e131c",
    color: "white",
    border: "1px solid #303b4d",
    borderRadius: 7,
    padding: 12,
    marginBottom: 18,
    fontSize: 14,
  },
  button: {
    background: "#e8174b",
    color: "white",
    border: 0,
    borderRadius: 7,
    padding: 13,
    fontWeight: "bold",
    cursor: "pointer",
    marginTop: 8,
  },
  error: {
    color: "#ff718d",
    fontSize: 13,
  },
};
