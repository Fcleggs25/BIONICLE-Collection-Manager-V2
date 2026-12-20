
import { useEffect, useMemo, useState } from "react";
import {
  Search,
  Plus,
  SlidersHorizontal,
  ChevronDown,
  Boxes,
  CheckCircle2,
  CircleDashed,
  Package,
  X,
  Pencil,
  Trash2,
  LogOut,
  Calendar,
  ExternalLink,
} from "lucide-react";

import { signOut } from "firebase/auth";
import { auth } from "./firebase";

import {
  loadEntries,
  addEntry,
  updateEntry,
  deleteEntry,
} from "./collectionService";

import "./App.css";
import Collectibles from "./Collectibles";

const statusLabels = {
  owned: "Complete",
  incomplete: "Incomplete",
  "not-owned": "Not Owned",
};

function App({ user }) {
  const [sets, setSets] = useState([]);
  const [activePage, setActivePage] = useState("sets");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dbError, setDbError] = useState("");

  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [yearFilter, setYearFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All");
  const [sort, setSort] = useState("name");

  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState(null);

  // Load this user's collection from Firestore.
  useEffect(() => {
    let cancelled = false;

    async function fetchCollection() {
      setLoading(true);
      setDbError("");

      try {
        const entries = await loadEntries(user.uid);

        if (!cancelled) {
          setSets(entries.filter((entry) => entry.entryKind !== "collectible"));
        }
      } catch (error) {
        console.error("Failed to load collection:", error);

        if (!cancelled) {
          setDbError(
            "Could not load your collection. Check your connection and Firestore rules."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchCollection();

    return () => {
      cancelled = true;
    };
  }, [user.uid]);

  // Build the year filter from release years in the collection.
  const releaseYears = useMemo(() => {
    return [
      ...new Set(
        sets
          .map((set) => Number(set.releaseYear))
          .filter((year) => Number.isInteger(year) && year > 0)
      ),
    ].sort((a, b) => a - b);
  }, [sets]);

  // Find entries that still need a release year.
  const entriesWithoutYear = sets.filter(
    (set) => !Number.isInteger(Number(set.releaseYear)) ||
      Number(set.releaseYear) <= 0
  );

  const filteredSets = useMemo(() => {
    return sets
      .filter((set) => {
        const text = `${set.name || ""} ${set.number || ""} ${
          set.variant || ""
        }`.toLowerCase();

        return text.includes(search.toLowerCase());
      })
      .filter(
        (set) => groupFilter === "All" || set.group === groupFilter
      )
      .filter(
        (set) => statusFilter === "All" || set.status === statusFilter
      )
      .filter(
        (set) =>
          yearFilter === "All" ||
          String(set.releaseYear || "") === yearFilter
      )
      .filter(
        (set) => typeFilter === "All" || (set.type || "Official Set") === typeFilter
      )
      .sort((a, b) => {
        if (sort === "number") {
          return (a.number || "").localeCompare(b.number || "");
        }

        if (sort === "status") {
          return (a.status || "").localeCompare(b.status || "");
        }

        if (sort === "year") {
          return Number(a.releaseYear || 0) - Number(b.releaseYear || 0);
        }

        return (a.name || "").localeCompare(b.name || "");
      });
  }, [
    sets,
    search,
    groupFilter,
    statusFilter,
    yearFilter,
    typeFilter,
    sort,
  ]);

  const completeCount = filteredSets.filter(
    (set) => set.status === "owned"
  ).length;

  const progress =
    filteredSets.length === 0
      ? 0
      : Math.round((completeCount / filteredSets.length) * 100);

  // Save changes to Firestore, then update the displayed collection.
  async function updateSet(id, updates) {
    setDbError("");
    setSaving(true);

    try {
      await updateEntry(user.uid, id, updates);

      setSets((current) =>
        current.map((set) =>
          set.id === id ? { ...set, ...updates } : set
        )
      );

      setEditing(null);
      return true;
    } catch (error) {
      console.error("Failed to update entry:", error);
      setDbError("Could not save your changes. Please try again.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  // Add a new entry to Firestore.
  async function addSet(newSet) {
    setDbError("");
    setSaving(true);

    try {
      const entry = {
        ...newSet,
        missingParts: newSet.missingParts || [],
      };

      const id = await addEntry(user.uid, entry);

      setSets((current) => [...current, { ...entry, id }]);
      setShowAdd(false);
      return true;
    } catch (error) {
      console.error("Failed to add entry:", error);
      setDbError("Could not add this entry. Please try again.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  // Delete an entry from Firestore.
  async function deleteSet(id) {
    setDbError("");
    setSaving(true);

    try {
      await deleteEntry(user.uid, id);

      setSets((current) => current.filter((set) => set.id !== id));
      setEditing(null);
      return true;
    } catch (error) {
      console.error("Failed to delete entry:", error);
      setDbError("Could not delete this entry. Please try again.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  // Assign 2001 to all entries that don't have a release year.
  async function assignMissingYears() {
    if (entriesWithoutYear.length === 0 || saving) return;

    const confirmed = window.confirm(
      `Assign release year 2001 to ${entriesWithoutYear.length} entries that don't have a year?`
    );

    if (!confirmed) return;

    setDbError("");
    setSaving(true);

    try {
      await Promise.all(
        entriesWithoutYear.map((set) =>
          updateEntry(user.uid, set.id, { releaseYear: 2001 })
        )
      );

      const missingIds = new Set(
        entriesWithoutYear.map((set) => set.id)
      );

      setSets((current) =>
        current.map((set) =>
          missingIds.has(set.id)
            ? { ...set, releaseYear: 2001 }
            : set
        )
      );
    } catch (error) {
      console.error("Failed to assign release years:", error);
      setDbError(
        "Some release years could not be updated. Refresh the page and try again."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Failed to sign out:", error);
      setDbError("Could not sign out. Please try again.");
    }
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">
            <Boxes size={25} />
          </div>

          <div>
            <h1>BIONICLE</h1>
            <span>COLLECTION MANAGER</span>
          </div>
        </div>

        <div className="topbar-actions">
          <button
            className="icon-button"
            onClick={handleSignOut}
            title="Sign out"
            aria-label="Sign out"
            disabled={saving}
          >
            <LogOut size={17} />
          </button>

          {activePage === "sets" && (
            <button
              className="add-button"
              onClick={() => setShowAdd(true)}
              disabled={loading || saving}
            >
              <Plus size={18} />
              Add Entry
            </button>
          )}
        </div>
      </header>

      <main className="main">
        {dbError && (
          <div className="database-error" role="alert">
            {dbError}
          </div>
        )}

        <section className="welcome">
          <div>
            <p className="eyebrow">YOUR COLLECTION</p>
            <h2>Manage your collection.</h2>
            <p className="subtitle">
              Every set, every variant, every missing piece.
            </p>
          </div>
        </section>

        <div className="page-tabs">
          <button className={activePage === "sets" ? "page-tab active" : "page-tab"} onClick={() => setActivePage("sets")}>Sets</button>
          <button className={activePage === "collectibles" ? "page-tab active" : "page-tab"} onClick={() => setActivePage("collectibles")}>Collectibles</button>
        </div>

        {activePage === "collectibles" ? (
          <Collectibles user={user} />
        ) : (
          <>
        <section className="progress-panel">
          <div className="progress-heading">
            <div>
              <p className="eyebrow">COLLECTION PROGRESS</p>
              <h3>
                {completeCount}
                <span> / {filteredSets.length} entries complete</span>
              </h3>
            </div>

            <strong>{progress}%</strong>
          </div>

          <div className="progress-track">
            <div
              className="progress-fill"
              style={{ width: `${progress}%` }}
            />
          </div>

          <div className="progress-footer">
            <span>{filteredSets.length - completeCount} remaining</span>
            <span>{filteredSets.length} entries displayed</span>
          </div>
        </section>

        {entriesWithoutYear.length > 0 && (
          <div className="year-migration">
            <div>
              <strong>
                {entriesWithoutYear.length} entries need a release year
              </strong>
              <p>
                If these entries are all from 2001, you can assign that year
                to them together.
              </p>
            </div>

            <button
              className="add-button"
              onClick={assignMissingYears}
              disabled={saving || loading}
            >
              {saving ? "Updating..." : "Assign 2001"}
            </button>
          </div>
        )}

        <section className="toolbar">
          <div className="search-box">
            <Search size={18} />

            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search sets, names, or numbers..."
            />

            {search && (
              <button
                className="icon-button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <div className="filter-box">
            <SlidersHorizontal size={17} />

            <select
              value={groupFilter}
              onChange={(event) => setGroupFilter(event.target.value)}
            >
              <option>All</option>
              <option>Toa</option>
              <option>Matoran</option>
              <option>Turaga</option>
              <option>Rahi</option>
              <option>Vehicle</option>
              <option>Other</option>
            </select>
          </div>

          <div className="filter-box">
            <Package size={17} />

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="All">All statuses</option>
              <option value="owned">Complete</option>
              <option value="incomplete">Incomplete</option>
              <option value="not-owned">Not owned</option>
            </select>
          </div>

          <div className="filter-box">
            <Calendar size={17} />

            <select
              value={yearFilter}
              onChange={(event) => setYearFilter(event.target.value)}
            >
              <option value="All">All years</option>

              {releaseYears.map((year) => (
                <option key={year} value={String(year)}>
                  {year}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-box">
            <Package size={17} />

            <select
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
              aria-label="Filter by set type"
            >
              <option value="All">All types</option>
              <option value="Official Set">Official Sets</option>
              <option value="Combiner">Combiners</option>
              <option value="Contest Winner">Contest Winners</option>
              <option value="Fanon Contest">Fanon Contest</option>
              <option value="Personal MOC">Personal MOCs</option>
            </select>
          </div>

          <div className="filter-box">
            <ChevronDown size={17} />

            <select
              value={sort}
              onChange={(event) => setSort(event.target.value)}
            >
              <option value="name">Name A–Z</option>
              <option value="number">Set number</option>
              <option value="status">Status</option>
              <option value="year">Release year</option>
            </select>
          </div>
        </section>

        <div className="results-heading">
          <h3>Collection</h3>
          <span>{filteredSets.length} entries</span>
        </div>

        {loading ? (
          <div className="empty-state">
            <p>Loading your collection...</p>
          </div>
        ) : filteredSets.length === 0 ? (
          <div className="empty-state">
            <Boxes size={38} />
            <h3>No entries found</h3>
            <p>Try changing your search or filters.</p>
          </div>
        ) : (
          <section className="collection-grid">
            {filteredSets.map((set) => (
              <article className="set-card" key={set.id}>
                <div className="set-image">
                  {set.image ? (
                    <img src={set.image} alt={set.name} />
                  ) : (
                    <div className="image-placeholder">
                      <Boxes size={42} />
                      <span>SET IMAGE</span>
                    </div>
                  )}

                  <span className={`status-badge ${set.status}`}>
                    {set.status === "owned" && (
                      <CheckCircle2 size={13} />
                    )}

                    {set.status === "incomplete" && (
                      <CircleDashed size={13} />
                    )}

                    {statusLabels[set.status] || "Not Owned"}
                  </span>
                </div>

                <div className="set-info">
                  <div className="set-title-row">
                    <div>
                      <h4>{set.name}</h4>
                      <p className="variant">{set.variant}</p>
                    </div>

                    <button
                      className="icon-button edit-button"
                      onClick={() => setEditing(set)}
                      title="Edit entry"
                      aria-label={`Edit ${set.name}`}
                    >
                      <Pencil size={16} />
                    </button>
                  </div>

                  <div className="set-details">
                    <span>Set #{set.number || "Custom"}</span>
                    <span>{set.group}</span>
                    <span>{set.type}</span>
                    <span>
                      {set.releaseYear ? `Released ${set.releaseYear}` : "Year not set"}
                    </span>
                  </div>

                  {set.status === "incomplete" && (
                    <button
                      className="missing-parts-button"
                      onClick={() => setEditing(set)}
                    >
                      {(set.missingParts || []).length} missing part
                      {(set.missingParts || []).length === 1
                        ? ""
                        : "s"}{" "}
                      · View details
                    </button>
                  )}

                  {set.instructionsUrl && (
                    <a
                      className="instructions-text-link"
                      href={set.instructionsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      View Instructions
                    </a>
                  )}
                </div>
              </article>
            ))}
          </section>
        )}

          </>
        )}
      </main>

      {(showAdd || editing) && (
        <EntryModal
          key={editing?.id || "new-entry"}
          entry={editing}
          saving={saving}
          onClose={() => {
            if (saving) return;

            setShowAdd(false);
            setEditing(null);
          }}
          onSave={async (entry) => {
            if (editing) {
              await updateSet(editing.id, entry);
            } else {
              await addSet(entry);
            }
          }}
          onDelete={editing ? () => deleteSet(editing.id) : null}
        />
      )}
    </div>
  );
}

function EntryModal({
  entry,
  onClose,
  onSave,
  onDelete,
  saving,
}) {
  const [name, setName] = useState(entry?.name || "");
  const [number, setNumber] = useState(entry?.number || "");
  const [releaseYear, setReleaseYear] = useState(
    entry?.releaseYear ? String(entry.releaseYear) : ""
  );
  const [group, setGroup] = useState(entry?.group || "Toa");
  const [type, setType] = useState(entry?.type || "Official Set");
  const [variant, setVariant] = useState(entry?.variant || "");
  const [status, setStatus] = useState(
    entry?.status || "not-owned"
  );
  const [image, setImage] = useState(entry?.image || "");
  const [instructionsUrl, setInstructionsUrl] = useState(
    entry?.instructionsUrl || ""
  );
  const [missingParts, setMissingParts] = useState(
    entry?.missingParts || []
  );

  function addMissingPart() {
    setMissingParts((current) => [
      ...current,
      { part: "", color: "", quantity: 1 },
    ]);
  }

  function updateMissingPart(index, field, value) {
    setMissingParts((current) =>
      current.map((part, i) =>
        i === index ? { ...part, [field]: value } : part
      )
    );
  }

  function removeMissingPart(index) {
    setMissingParts((current) =>
      current.filter((_, i) => i !== index)
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const cleanMissingParts =
      status === "incomplete"
        ? missingParts.filter(
            (part) =>
              part.part.trim() !== "" ||
              part.color.trim() !== ""
          )
        : [];

    const parsedYear = releaseYear.trim()
      ? Number(releaseYear)
      : null;

    if (
      parsedYear !== null &&
      (!Number.isInteger(parsedYear) ||
        parsedYear < 1990 ||
        parsedYear > 2100)
    ) {
      window.alert("Please enter a valid release year.");
      return;
    }

    await onSave({
      name: name.trim(),
      number: number.trim(),
      releaseYear: parsedYear,
      group,
      type,
      variant: variant.trim(),
      status,
      image: image.trim(),
      instructionsUrl: instructionsUrl.trim(),
      missingParts: cleanMissingParts,
    });
  }

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        className="modal"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <p className="eyebrow">
              {entry ? "EDIT ENTRY" : "NEW ENTRY"}
            </p>

            <h2>
              {entry ? "Edit collection entry" : "Add to collection"}
            </h2>
          </div>

          <button
            className="icon-button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <label>
            Entry name *
            <input
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
              disabled={saving}
            />
          </label>

          <div className="form-row">
            <label>
              Set number
              <input
                value={number}
                onChange={(event) => setNumber(event.target.value)}
                disabled={saving}
              />
            </label>

            <label>
              Year released
              <input
                type="number"
                min="1990"
                max="2100"
                step="1"
                value={releaseYear}
                onChange={(event) => setReleaseYear(event.target.value)}
                placeholder="2001"
                disabled={saving}
              />
            </label>
          </div>

          <label>
            Variant
            <input
              value={variant}
              onChange={(event) => setVariant(event.target.value)}
              placeholder="Toa Mata, Turaga..."
              disabled={saving}
            />
          </label>

          <div className="form-row">
            <label>
              Group
              <select
                value={group}
                onChange={(event) => setGroup(event.target.value)}
                disabled={saving}
              >
                {[
                  "Toa",
                  "Matoran",
                  "Turaga",
                  "Rahi",
                  "Vehicle",
                  "Other",
                ].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>

            <label>
              Type
              <select
                value={type}
                onChange={(event) => setType(event.target.value)}
                disabled={saving}
              >
                {[
                  "Official Set",
                  "Combiner",
                  "Contest Winner",
                  "Fanon Contest",
                  "Personal MOC",
                ].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
          </div>

          <label>
            Collection status
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              disabled={saving}
            >
              <option value="owned">Complete</option>
              <option value="incomplete">Incomplete</option>
              <option value="not-owned">Not owned</option>
            </select>
          </label>

          <label>
            Image URL (optional)
            <input
              value={image}
              onChange={(event) => setImage(event.target.value)}
              placeholder="https://..."
              disabled={saving}
            />
          </label>

          <label>
            Instructions PDF URL (optional)
            <input
              type="url"
              value={instructionsUrl}
              onChange={(event) => setInstructionsUrl(event.target.value)}
              placeholder="https://..."
              disabled={saving}
            />
            <small>Paste a direct link to the building instructions PDF.</small>
          </label>

          {status === "incomplete" && (
            <div className="missing-section">
              <div className="missing-heading">
                <h3>Missing pieces</h3>

                <button
                  type="button"
                  className="text-button"
                  onClick={addMissingPart}
                  disabled={saving}
                >
                  <Plus size={15} /> Add piece
                </button>
              </div>

              {missingParts.map((part, index) => (
                <div className="missing-row" key={index}>
                  <input
                    placeholder="Piece name"
                    value={part.part}
                    onChange={(event) =>
                      updateMissingPart(
                        index,
                        "part",
                        event.target.value
                      )
                    }
                    disabled={saving}
                  />

                  <input
                    placeholder="Color"
                    value={part.color}
                    onChange={(event) =>
                      updateMissingPart(
                        index,
                        "color",
                        event.target.value
                      )
                    }
                    disabled={saving}
                  />

                  <input
                    type="number"
                    min="1"
                    value={part.quantity}
                    onChange={(event) =>
                      updateMissingPart(
                        index,
                        "quantity",
                        Math.max(1, Number(event.target.value))
                      )
                    }
                    disabled={saving}
                  />

                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => removeMissingPart(index)}
                    disabled={saving}
                    aria-label="Remove missing piece"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="modal-actions">
            {onDelete && (
              <button
                type="button"
                className="delete-button"
                onClick={onDelete}
                disabled={saving}
              >
                Delete
              </button>
            )}

            <button
              type="button"
              className="cancel-button"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="add-button"
              disabled={saving}
            >
              {saving ? "Saving..." : "Save Entry"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default App;
