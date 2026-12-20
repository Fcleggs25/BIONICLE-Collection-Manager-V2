import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Search, Package, X, Save, Download, Upload, ExternalLink } from "lucide-react";
import { loadEntries, addEntry, updateEntry } from "./collectionService";

const GREAT_KANOHI_COLORS = ["Red", "Blue", "Green", "Brown", "Black", "White", "Silver", "Gold"];
const GREAT_MASKS = ["Hau", "Kaukau", "Miru", "Kakama", "Pakari", "Akaku"];
const NOBLE_MASKS = ["Huna", "Rau", "Mahiki", "Komau", "Ruru", "Matatu"];
const TURAGA_COLORS = ["Orange", "Light Blue", "Lime Green", "Tan", "Dark Gray", "Light Gray"];
const KRANA_TYPES = ["Xa", "Za", "Vu", "Ca", "Yo", "Ja", "Su", "Bo"];
const BOHROK_COLORS = ["Tahnok Red", "Gahlok Blue", "Lehvak Green", "Pahrak Brown", "Nuhvok Black", "Kohrak White"];
const KRAATA_COLORS = ["Red", "Orange", "Yellow", "Green", "Blue", "Purple", "White"];
const STAGES = ["Stage 1", "Stage 2", "Stage 3", "Stage 4", "Stage 5", "Stage 6"];
const COLLECTIBLE_TABS = ["Great Kanohi", "Noble Kanohi", "Krana", "Kraata", "Kanoka Disks"];

const METRU_DATA = {
  1: { name: "Ta-Metru", trait: "Stronger throws" },
  2: { name: "Ga-Metru", trait: "Guided by thoughts" },
  3: { name: "Po-Metru", trait: "Deflects other disks" },
  4: { name: "Ko-Metru", trait: "Dodges obstacles" },
  5: { name: "Le-Metru", trait: "Flies further" },
  6: { name: "Onu-Metru", trait: "Returns to thrower" },
};
const KANOKA_POWERS = {
  1: "Reconstitute at Random", 2: "Freeze", 3: "Weaken", 4: "Remove Poison",
  5: "Enlarge", 6: "Shrink", 7: "Regenerate", 8: "Teleport", 9: "Time",
};

function parseKanokaCode(code) {
  if (!/^[1-6][1-9][1-9]$/.test(code)) return null;
  const metruDigit = Number(code[0]);
  const powerDigit = Number(code[1]);
  const levelDigit = Number(code[2]);
  const metru = METRU_DATA[metruDigit];
  const powerLabel = KANOKA_POWERS[powerDigit];
  const levelLabel = levelDigit === 9
    ? "Great Kanoka Disk (six exist in lore)"
    : `Power Level ${levelDigit}${levelDigit === 8 ? " (can forge Great Kanohi masks)" : ""}`;
  return {
    code, metruDigit, metru: metru.name, flightTrait: metru.trait,
    powerDigit, powerLabel, levelDigit, levelLabel,
    groupKey: `${metruDigit}-${powerDigit}`,
  };
}

function makeCatalog() {
  const items = [];
  GREAT_MASKS.forEach((mask) => GREAT_KANOHI_COLORS.forEach((color) => items.push({
    key: `kanohi-great-${mask}-${color}`.toLowerCase().replaceAll(" ", "-"),
    category: "Kanohi", maskType: "Great Kanohi", name: `Great ${mask}`, variant: color,
    description: `Great Kanohi ${mask} in ${color}.`, releaseYear: 2001,
  })));
  NOBLE_MASKS.forEach((mask) => TURAGA_COLORS.forEach((color) => items.push({
    key: `kanohi-noble-${mask}-${color}`.toLowerCase().replaceAll(" ", "-"),
    category: "Kanohi", maskType: "Noble Kanohi", name: `Noble ${mask}`, variant: color,
    description: `Noble Kanohi ${mask} in ${color}.`, releaseYear: 2001,
  })));
  KRANA_TYPES.forEach((type) => BOHROK_COLORS.forEach((color) => items.push({
    key: `krana-${type}-${color}`.toLowerCase().replaceAll(" ", "-"),
    category: "Krana", name: `Krana ${type}`, variant: color,
    description: `Standard ${type} Krana associated with ${color} Bohrok. Mark alive/dead condition in notes.`, releaseYear: 2002,
  })));
  KRAATA_COLORS.forEach((color) => Array.from({ length: 6 }, (_, stage) => items.push({
    key: `kraata-${color}-${stage + 1}`.toLowerCase(), category: "Kraata",
    name: `Kraata ${color}`, variant: STAGES[stage], description: `Standard ${color} Kraata, ${STAGES[stage]}.`, releaseYear: 2003,
  })));
  return items;
}

const CATALOG = makeCatalog();
const STATUSES = [
  { value: "not-owned", label: "Not Owned" },
  { value: "incomplete", label: "Incomplete" },
  { value: "owned", label: "Complete" },
];

function itemFromDiskCode(code) {
  const parsed = parseKanokaCode(code);
  if (!parsed) return null;
  return {
    key: `custom-kanoka-${code}`, category: "Kanoka Disks", name: `Kanoka Disk ${code}`,
    variant: `${parsed.metru} · ${parsed.powerLabel} · ${parsed.levelDigit === 9 ? "Great Disk" : `Level ${parsed.levelDigit}`}`,
    description: `Disk code ${code}. ${parsed.metru}: ${parsed.flightTrait}. Power: ${parsed.powerLabel}. ${parsed.levelLabel}.`,
    releaseYear: 2004, ...parsed,
  };
}

export default function Collectibles({ user }) {
  const [saved, setSaved] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState("");
  const [error, setError] = useState("");
  const [category, setCategory] = useState("Great Kanohi");
  const [status, setStatus] = useState("All");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(null);
  const [notes, setNotes] = useState("");
  const [image, setImage] = useState("");
  const [instructionsUrl, setInstructionsUrl] = useState("");
  const [diskCode, setDiskCode] = useState("");
  const [diskMessage, setDiskMessage] = useState("");
  const [backupMessage, setBackupMessage] = useState("");
  const importInputRef = useRef(null);
  const registeringDiskRef = useRef(false);

  useEffect(() => {
    let alive = true;
    loadEntries(user.uid).then((entries) => {
      if (alive) setSaved(entries.filter((entry) => entry.entryKind === "collectible"));
    }).catch((e) => {
      console.error(e);
      if (alive) setError("Could not load collectibles. Check Firestore access.");
    }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [user.uid]);

  const allItems = useMemo(() => {
    const custom = saved
      .filter((entry) => entry.catalogKey?.startsWith("custom-kanoka-"))
      .map((entry) => itemFromDiskCode(entry.diskCode || entry.catalogKey.replace("custom-kanoka-", "")))
      .filter(Boolean);
    return [...CATALOG, ...custom];
  }, [saved]);
  const savedByKey = useMemo(() => new Map(saved.map((entry) => [entry.catalogKey, entry])), [saved]);

  const visible = useMemo(() => {
    const filtered = allItems.filter((item) => {
      const entry = savedByKey.get(item.key);
      const currentStatus = entry?.status || "not-owned";
      const text = `${item.name} ${item.variant} ${item.description}`.toLowerCase();
      const categoryMatches =
        category === "Great Kanohi" ? item.maskType === "Great Kanohi" :
        category === "Noble Kanohi" ? item.maskType === "Noble Kanohi" :
        item.category === category;
      return categoryMatches && (status === "All" || currentStatus === status) && text.includes(search.toLowerCase());
    });
    if (category === "Kanoka Disks") {
      filtered.sort((a, b) => a.metruDigit - b.metruDigit || a.powerDigit - b.powerDigit || a.levelDigit - b.levelDigit);
    }
    return filtered;
  }, [allItems, savedByKey, category, status, search]);

  const ownedCount = allItems.filter((item) => savedByKey.get(item.key)?.status === "owned").length;
  const progressGroups = useMemo(() => {
    const groups = [
      { label: "Great Kanohi", items: CATALOG.filter((item) => item.maskType === "Great Kanohi") },
      { label: "Noble Kanohi", items: CATALOG.filter((item) => item.maskType === "Noble Kanohi") },
      { label: "Krana", items: CATALOG.filter((item) => item.category === "Krana") },
      { label: "Kraata", items: CATALOG.filter((item) => item.category === "Kraata") },
      { label: "Kanoka Disks", items: allItems.filter((item) => item.category === "Kanoka Disks") },
    ];
    return groups.map((group) => ({
      ...group,
      complete: group.items.filter((item) => savedByKey.get(item.key)?.status === "owned").length,
      total: group.items.length,
    }));
  }, [allItems, savedByKey]);
  const diskPreview = diskCode.length === 3 ? parseKanokaCode(diskCode) : null;

  async function saveItem(item, updates) {
    setError("");
    setSavingKey(item.key);
    const existing = savedByKey.get(item.key);
    const record = {
      entryKind: "collectible", catalogKey: item.key, category: item.category,
      name: item.name, variant: item.variant, releaseYear: item.releaseYear || null,
      status: existing?.status || "not-owned", notes: existing?.notes || "", image: existing?.image || "",
      instructionsUrl: existing?.instructionsUrl || "",
      ...updates,
    };
    try {
      if (existing?.id) {
        await updateEntry(user.uid, existing.id, record);
        setSaved((current) => current.map((e) => e.id === existing.id ? { ...e, ...record } : e));
      } else {
        const id = await addEntry(user.uid, record);
        setSaved((current) => [...current, { ...record, id }]);
      }
      return true;
    } catch (e) {
      console.error(e);
      setError("Could not save collectible. Please try again.");
      return false;
    } finally { setSavingKey(""); }
  }

  function exportBackup() {
    const records = saved.map(({ id, userId, uid, ...record }) => record);
    const backup = {
      app: "BIONICLE Collection Manager",
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      collectibles: records,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `bionicle-collection-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setBackupMessage(`Exported ${records.length} collectible records.`);
  }

  async function importBackup(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBackupMessage("");
    try {
      const parsed = JSON.parse(await file.text());
      const records = Array.isArray(parsed) ? parsed : parsed.collectibles;
      if (!Array.isArray(records)) throw new Error("This file does not contain a collectibles backup.");
      const valid = records.filter((record) =>
        record && record.entryKind === "collectible" && typeof record.catalogKey === "string" &&
        ["not-owned", "incomplete", "owned"].includes(record.status)
      );
      if (!valid.length) throw new Error("No valid collectible records were found in this backup.");
      const unique = [...new Map(valid.map((record) => [record.catalogKey, record])).values()];
      if (!window.confirm(`Import ${unique.length} collectible records? Matching items will be updated with the backup's status, notes, image, and instructions link.`)) return;

      let imported = 0;
      for (const record of unique) {
        const item = CATALOG.find((entry) => entry.key === record.catalogKey) ||
          (record.catalogKey.startsWith("custom-kanoka-") ? itemFromDiskCode(record.diskCode || record.catalogKey.replace("custom-kanoka-", "")) : null);
        if (!item) continue;
        const { id, userId, uid, ...safeRecord } = record;
        const ok = await saveItem(item, {
          ...safeRecord,
          status: record.status,
          notes: typeof record.notes === "string" ? record.notes : "",
          image: typeof record.image === "string" ? record.image : "",
          instructionsUrl: typeof record.instructionsUrl === "string" ? record.instructionsUrl : "",
        });
        if (!ok) throw new Error(`Could not import ${record.catalogKey}. Import stopped; already imported records remain saved.`);
        imported += 1;
      }
      setBackupMessage(`Imported ${imported} collectible records. Existing matching entries were updated; no duplicate entries were created.`);
    } catch (e) {
      console.error(e);
      setBackupMessage(e.message || "Could not import this backup.");
    } finally {
      event.target.value = "";
    }
  }

  async function registerDiskCode(code) {
    if (registeringDiskRef.current) return;
    const item = itemFromDiskCode(code);
    if (!item) {
      setDiskMessage("Valid codes use Metru 1–6, power 1–9, and level 1–9.");
      return;
    }
    registeringDiskRef.current = true;
    const alreadyRegistered = !!savedByKey.get(item.key);
    setDiskMessage(alreadyRegistered ? `Updating registered disk ${code}…` : `Registering ${code}…`);
    const success = await saveItem(item, {
      diskCode: code, metruDigit: item.metruDigit, metru: item.metru, flightTrait: item.flightTrait,
      powerDigit: item.powerDigit, power: item.powerLabel, level: item.levelDigit, levelLabel: item.levelLabel,
    });
    setDiskMessage(success ? `${alreadyRegistered ? "Already registered" : "Registered"} ${code}: ${item.metru} · ${item.powerLabel} · ${item.levelLabel}. Existing status preserved.` : "Could not register this disk. Please try again.");
    if (success) setDiskCode("");
    registeringDiskRef.current = false;
  }

  function openDetails(item) {
    const entry = savedByKey.get(item.key);
    setSelected(item); setNotes(entry?.notes || ""); setImage(entry?.image || "");
    setInstructionsUrl(entry?.instructionsUrl || "");
  }

  const gridClass = category === "Noble Kanohi" ? "noble-kanohi-grid" :
    category === "Great Kanohi" ? "great-kanohi-grid" :
    category === "Krana" ? "krana-grid" : category === "Kraata" ? "kraata-grid" : "kanoka-disks-grid";

  return <section className="collectibles-page">
    <div className="collectibles-heading"><div><p className="eyebrow">COLLECTIBLE CHECKLIST</p><h2>Build your collection.</h2><p className="subtitle">Standard variants are generated automatically. Mark each item as you find it.</p></div><div className="collectibles-count"><strong>{ownedCount}</strong><span>/ {allItems.length} complete</span></div></div>
    <div className="collectibles-progress"><div style={{ width: `${allItems.length ? ownedCount / allItems.length * 100 : 0}%` }} /></div>
    <div className="category-progress-grid" aria-label="Progress by collectible category">
      {progressGroups.map((group) => <div className="category-progress-card" key={group.label}>
        <div className="category-progress-label"><strong>{group.label}</strong><span>{group.complete} / {group.total}{group.label === "Kanoka Disks" ? " registered" : " complete"}</span></div>
        <div className="category-progress-track"><div style={{ width: `${group.total ? group.complete / group.total * 100 : 0}%` }} /></div>
      </div>)}
    </div>
    <div className="backup-toolbar">
      <button type="button" className="backup-button" onClick={exportBackup} disabled={loading}><Download size={16}/> Export JSON backup</button>
      <button type="button" className="backup-button" onClick={() => importInputRef.current?.click()}><Upload size={16}/> Import backup</button>
      <input ref={importInputRef} type="file" accept="application/json,.json" className="backup-file-input" onChange={importBackup} />
      {backupMessage && <p className="backup-message" role="status">{backupMessage}</p>}
    </div>
    {error && <div className="database-error" role="alert">{error}</div>}

    {category === "Kanoka Disks" && <div className="disk-auto-register">
      <label htmlFor="kanoka-code">Register Kanoka Disk by code</label>
      <input id="kanoka-code" value={diskCode} onChange={(event) => {
        const code = event.target.value.replace(/\D/g, "").slice(0, 3);
        setDiskCode(code);
        setDiskMessage("");
        if (code.length === 3) {
          if (parseKanokaCode(code)) registerDiskCode(code);
          else setDiskMessage("Invalid code. Use Metru 1–6, power 1–9, and level 1–9.");
        }
      }} placeholder="Enter 3-digit code" inputMode="numeric" maxLength={3} aria-describedby="kanoka-code-help" />
      <div id="kanoka-code-help" className="disk-code-preview">{diskPreview
        ? `${diskPreview.metru} · ${diskPreview.flightTrait} · ${diskPreview.powerLabel} · ${diskPreview.levelLabel}`
        : "Type the three digits; Metru, power, and level are identified automatically."}</div>
      {diskMessage && <p className="disk-register-message" role="status">{diskMessage}</p>}
    </div>}

    <div className="collectible-type-tabs" role="tablist" aria-label="Collectible type">
      {COLLECTIBLE_TABS.map((type) => <button key={type} role="tab" aria-selected={category === type}
        className={category === type ? "collectible-type-tab active" : "collectible-type-tab"}
        onClick={() => { setCategory(type); setSearch(""); }}>{type}</button>)}
    </div>

    <div className="collectibles-toolbar"><div className="search-box"><Search size={17}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder={`Search ${category}...`}/></div>
      <select value={status} onChange={e => setStatus(e.target.value)}><option value="All">All statuses</option>{STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}</select>
    </div>

    <div className={`collectibles-grid ${gridClass}`}>
      {loading ? <p>Loading checklist...</p> : visible.map((item, index) => {
        const entry = savedByKey.get(item.key);
        const current = entry?.status || "not-owned";
        const previous = visible[index - 1];
        const showKanokaGroup = category === "Kanoka Disks" && (!previous || previous.groupKey !== item.groupKey);
        return <Fragment key={item.key}>
          {showKanokaGroup && <div className="kanoka-group-heading"><strong>{item.metru} · {item.powerLabel}</strong><span>{item.flightTrait}</span></div>}
          <article className="collectible-card" onClick={() => openDetails(item)}>
            <div className="collectible-image">{entry?.image || (selected?.key === item.key && image)
              ? <img src={entry?.image || image} alt={item.name}/>
              : <div className="collectible-placeholder"><Package size={32}/><small>{item.category.toUpperCase()}</small></div>}</div>
            <div className="collectible-info"><h4>{item.name}</h4><p>{item.variant}</p><div className="collectible-actions">
              {STATUSES.map(s => <button key={s.value} className={current === s.value ? `status-choice selected ${s.value}` : `status-choice ${s.value}`}
                title={s.label} aria-label={`${s.label}: ${item.name} ${item.variant}`} aria-pressed={current === s.value} disabled={savingKey === item.key}
                onClick={e => { e.stopPropagation(); saveItem(item, { status: s.value }); }}>{s.value === "owned" ? "✓" : s.value === "incomplete" ? "◐" : "○"}</button>)}
            </div></div>
          </article>
        </Fragment>;
      })}
    </div>
    {!loading && visible.length === 0 && <div className="empty-state">No collectibles match these filters.</div>}

    {selected && <div className="modal-backdrop" onMouseDown={() => setSelected(null)}><div className="modal collectible-modal" onMouseDown={e => e.stopPropagation()}>
      <div className="modal-header"><div><p className="eyebrow">{(selected.maskType || selected.category).toUpperCase()} DETAILS</p><h2>{selected.name}</h2><p>{selected.variant}</p></div>
        <button className="icon-button" onClick={() => setSelected(null)} aria-label="Close"><X size={20}/></button></div>
      <p>{selected.description}</p>
      {selected.category === "Kanoka Disks" && <div className="kanoka-detail-breakdown"><p><strong>Metru:</strong> {selected.metru} — {selected.flightTrait}</p><p><strong>Power:</strong> {selected.powerLabel}</p><p><strong>Power level:</strong> {selected.levelLabel}</p></div>}
      <label>Image URL<input type="url" value={image} onChange={e => setImage(e.target.value)} placeholder="https://..."/></label>
      <label>Instructions PDF URL<input type="url" value={instructionsUrl} onChange={e => setInstructionsUrl(e.target.value)} placeholder="Paste a link to the set instructions PDF"/></label>
      {instructionsUrl.trim() && <a className="add-button instructions-link" href={instructionsUrl.trim()} target="_blank" rel="noopener noreferrer"><ExternalLink size={16}/> View Instructions</a>}
      <label>Notes (e.g. alive/dead Krana condition)<textarea value={notes} onChange={e => setNotes(e.target.value)} rows={4}/></label>
      <div className="modal-actions"><button className="cancel-button" onClick={() => setSelected(null)}>Close</button>
        <button className="add-button" disabled={!!savingKey} onClick={async () => { await saveItem(selected, { notes: notes.trim(), image: image.trim(), instructionsUrl: instructionsUrl.trim() }); setSelected(null); }}><Save size={16}/> Save details</button></div>
    </div></div>}
  </section>;
}
